import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { MODO_DEMO, SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import type {
  Agendamento, Bloqueio, CobrancaPix, Estabelecimento, HorarioFuncionamento, Membro, Pacote, PacoteDoCliente,
  PerguntaFicha, Promocao, Servico, Usuario,
} from '../tipos';
import type { Api, Vinculo } from './api';

// =============================================================
//  API real (Supabase). As regras de acesso ficam no banco (RLS):
//  cliente só vê o que é dele, profissional só a própria agenda.
// =============================================================

let _sb: SupabaseClient | null = null;
const sb = () => {
  if (!_sb) {
    _sb = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_ANON_KEY || 'x', {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web' },
    });
  }
  return _sb;
};

const erro = (e: { message?: string } | null) => { if (e) throw new Error(e.message ?? 'Algo deu errado.'); };
const minuto = (t?: string | null) => (t ?? '').slice(0, 5);

// ---- conversão banco -> app ----
// deno-lint-ignore no-explicit-any
type Linha = any;
const paraEst = (r: Linha): Estabelecimento => ({
  id: r.id, slug: r.slug, nome: r.nome, tipo: r.tipo, cor: r.cor, endereco: r.endereco ?? undefined, telefone: r.telefone ?? undefined,
  chavePix: r.chave_pix ?? undefined, intervaloMin: r.intervalo_min, sinalPercentual: r.sinal_percentual, assinaturaAtiva: r.assinatura_ativa,
});
const paraServico = (r: Linha): Servico => ({
  id: r.id, estabelecimentoId: r.estabelecimento_id, nome: r.nome, categoria: r.categoria, duracaoMin: r.duracao_min,
  preco: Number(r.preco), exigeSinal: r.exige_sinal, ativo: r.ativo,
});
const paraMembro = (r: Linha): Membro => ({
  id: r.id, estabelecimentoId: r.estabelecimento_id, userId: r.user_id ?? `convite:${r.email_convite}`, nome: r.nome, papel: r.papel,
  comissaoPct: Number(r.comissao_pct), atende: r.atende, ativo: r.ativo, servicoIds: (r.membro_servicos ?? []).map((x: Linha) => x.servico_id),
});
const SEL_AG = '*, servicos(nome), membros(nome), perfis(nome)';
const paraAg = (r: Linha): Agendamento => ({
  id: r.id, estabelecimentoId: r.estabelecimento_id, clienteId: r.cliente_id, clienteNome: r.perfis?.nome ?? 'Cliente',
  profissionalId: r.profissional_id, profissionalNome: r.membros?.nome ?? '', servicoId: r.servico_id, servicoNome: r.servicos?.nome ?? '',
  inicio: r.inicio, fim: r.fim, status: r.status, preco: Number(r.preco), pagamento: r.pagamento, valorPago: Number(r.valor_pago),
  pacoteClienteId: r.pacote_cliente_id ?? undefined, criadoEm: r.criado_em,
});
const paraPacoteCliente = (r: Linha): PacoteDoCliente => ({
  id: r.id, pacoteId: r.pacote_id, nome: r.pacotes?.nome ?? '', servicoId: r.pacotes?.servico_id ?? '', clienteId: r.cliente_id,
  sessoesTotal: r.sessoes_total, sessoesRestantes: r.sessoes_restantes, validade: r.validade,
});
const paraUsuario = (u: Linha): Usuario => ({ id: u.id, email: u.email ?? '', nome: u.user_metadata?.nome ?? u.user_metadata?.full_name ?? (u.email ?? '').split('@')[0] });

async function meuId() {
  const { data } = await sb().auth.getUser();
  if (!data.user) throw new Error('Entre na sua conta primeiro.');
  return data.user.id;
}

async function chamarPix(corpo: Record<string, string>): Promise<{ copia_e_cola: string; expira_em: string; valor: number }> {
  const { data, error } = await sb().functions.invoke('pix-criar', { body: corpo });
  if (error) throw new Error('Não foi possível gerar o Pix agora.');
  if (data?.erro) throw new Error(data.erro);
  return data;
}

export const apiSupabase: Api = {
  async usuarioAtual() {
    if (MODO_DEMO) return null;
    const { data } = await sb().auth.getSession();
    return data.session?.user ? paraUsuario(data.session.user) : null;
  },
  aoMudarSessao(cb) {
    if (MODO_DEMO) return () => {};
    const { data } = sb().auth.onAuthStateChange((_e, s) => {
      if (s?.user) sb().rpc('aceitar_convites').then(() => cb(paraUsuario(s.user)));
      else cb(null);
    });
    return () => data.subscription.unsubscribe();
  },
  async entrar(email, senha) {
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message);
  },
  async cadastrar(nome, email, senha, telefone) {
    const { error } = await sb().auth.signUp({ email: email.trim(), password: senha, options: { data: { nome, telefone } } });
    erro(error);
  },
  async entrarComProvedor(provedor) {
    if (Platform.OS === 'web') {
      const { error } = await sb().auth.signInWithOAuth({ provider: provedor, options: { redirectTo: window.location.origin } });
      erro(error); return;
    }
    const redirectTo = Linking.createURL('/entrar');
    const { data, error } = await sb().auth.signInWithOAuth({ provider: provedor, options: { redirectTo, skipBrowserRedirect: true } });
    erro(error);
    const res = await WebBrowser.openAuthSessionAsync(data!.url ?? '', redirectTo);
    if (res.type !== 'success') return;
    const code = new URL(res.url).searchParams.get('code');
    if (code) erro((await sb().auth.exchangeCodeForSession(code)).error);
  },
  async sair() { await sb().auth.signOut(); },

  async vinculos(userId) {
    const [m, c] = await Promise.all([
      sb().from('membros').select('id, papel, estabelecimentos(*)').eq('user_id', userId).eq('ativo', true),
      sb().from('clientes_estabelecimento').select('estabelecimentos(*)').eq('cliente_id', userId),
    ]);
    erro(m.error); erro(c.error);
    const v: Vinculo[] = (m.data ?? []).map((r: Linha) => ({ estabelecimento: paraEst(r.estabelecimentos), papel: r.papel, membroId: r.id }));
    for (const r of c.data ?? []) {
      const e = paraEst((r as Linha).estabelecimentos);
      if (!v.some(x => x.estabelecimento.id === e.id)) v.push({ estabelecimento: e, papel: 'cliente' });
    }
    return v;
  },
  async buscarEstabelecimento(slug) {
    const s = slug.trim().toLowerCase().replace(/^.*\/e\//, '').replace(/\/$/, '');
    const { data } = await sb().from('estabelecimentos').select('*').eq('slug', s).maybeSingle();
    return data ? paraEst(data) : null;
  },
  async entrarComoCliente(estId) { erro((await sb().rpc('entrar_como_cliente', { p_est: estId })).error); },
  async criarEstabelecimento(d) {
    const { data, error } = await sb().rpc('criar_estabelecimento', { p_nome: d.nome, p_tipo: d.tipo, p_cor: d.cor, p_slug: d.slug });
    erro(error); return paraEst(data);
  },
  async salvarEstabelecimento(e) {
    erro((await sb().from('estabelecimentos').update({
      nome: e.nome, tipo: e.tipo, cor: e.cor, endereco: e.endereco, telefone: e.telefone, chave_pix: e.chavePix,
      intervalo_min: e.intervaloMin, sinal_percentual: e.sinalPercentual,
    }).eq('id', e.id)).error);
  },

  async servicos(estId) {
    const { data, error } = await sb().from('servicos').select('*').eq('estabelecimento_id', estId).order('categoria').order('nome');
    erro(error); return (data ?? []).map(paraServico);
  },
  async profissionais(estId) {
    const { data, error } = await sb().from('membros').select('*, membro_servicos(servico_id)').eq('estabelecimento_id', estId).eq('ativo', true).order('nome');
    erro(error); return (data ?? []).map(paraMembro);
  },
  async expediente(estId) {
    const { data, error } = await sb().from('expediente').select('*').eq('estabelecimento_id', estId);
    erro(error);
    return (data ?? []).map((r: Linha) => ({ diaSemana: r.dia_semana, abre: minuto(r.abre), fecha: minuto(r.fecha), pausaInicio: minuto(r.pausa_inicio) || undefined, pausaFim: minuto(r.pausa_fim) || undefined }));
  },
  async promocoes(estId) {
    const { data } = await sb().from('promocoes').select('*').eq('estabelecimento_id', estId);
    return (data ?? []).map((r: Linha): Promocao => ({ id: r.id, estabelecimentoId: r.estabelecimento_id, titulo: r.titulo, descricao: r.descricao, validaAte: r.valida_ate ?? undefined }));
  },
  async pacotes(estId) {
    const { data } = await sb().from('pacotes').select('*').eq('estabelecimento_id', estId);
    return (data ?? []).map((r: Linha): Pacote => ({ id: r.id, estabelecimentoId: r.estabelecimento_id, nome: r.nome, servicoId: r.servico_id, sessoes: r.sessoes, preco: Number(r.preco), validadeDias: r.validade_dias, ativo: r.ativo }));
  },
  async perguntasFicha(estId) {
    const { data } = await sb().from('fichas_modelo').select('perguntas').eq('estabelecimento_id', estId).maybeSingle();
    return (data?.perguntas ?? []) as PerguntaFicha[];
  },

  // Cliente não pode ler agendamentos de outros: usa a função ocupados(), que não devolve dados pessoais.
  async agendamentosPeriodo(estId, de, ate, profissionalId) {
    let q = sb().from('agendamentos').select(SEL_AG).eq('estabelecimento_id', estId).gte('inicio', de.toISOString()).lt('inicio', ate.toISOString()).order('inicio');
    if (profissionalId) q = q.eq('profissional_id', profissionalId);
    const { data, error } = await q;
    erro(error);
    const meus = (data ?? []).map(paraAg);
    const { data: oc } = await sb().rpc('ocupados', { p_est: estId, p_de: de.toISOString(), p_ate: ate.toISOString() });
    const conhecidos = new Set(meus.map(a => `${a.profissionalId}|${new Date(a.inicio).getTime()}`));
    const outros: Agendamento[] = (oc ?? []).filter((o: Linha) => !conhecidos.has(`${o.profissional_id}|${new Date(o.inicio).getTime()}`)).map((o: Linha) => ({
      id: `ocupado-${o.profissional_id}-${o.inicio}`, estabelecimentoId: estId, clienteId: '', clienteNome: 'Ocupado', profissionalId: o.profissional_id,
      profissionalNome: '', servicoId: '', servicoNome: '', inicio: o.inicio, fim: o.fim, status: 'confirmado', preco: 0, pagamento: 'local', valorPago: 0, criadoEm: o.inicio,
    }));
    return [...meus, ...(profissionalId ? outros.filter(o => o.profissionalId === profissionalId) : outros)];
  },
  async bloqueios(estId, de, ate) {
    const { data } = await sb().from('bloqueios').select('*').eq('estabelecimento_id', estId).lt('inicio', ate.toISOString()).gt('fim', de.toISOString());
    return (data ?? []).map((r: Linha): Bloqueio => ({ id: r.id, estabelecimentoId: r.estabelecimento_id, membroId: r.membro_id, inicio: r.inicio, fim: r.fim, motivo: r.motivo }));
  },
  async agendar(n) {
    const { data, error } = await sb().rpc('agendar', {
      p_est: n.estabelecimentoId, p_servico: n.servicoId, p_profissional: n.profissionalId, p_inicio: n.inicio.toISOString(),
      p_pagamento: n.pagamento, p_pacote_cliente: n.pacoteClienteId ?? null,
    });
    erro(error);
    const { data: completo } = await sb().from('agendamentos').select(SEL_AG).eq('id', (data as Linha).id).single();
    return paraAg(completo);
  },
  async meusAgendamentos(estId) {
    const uid = await meuId();
    const { data, error } = await sb().from('agendamentos').select(SEL_AG).eq('estabelecimento_id', estId).eq('cliente_id', uid).order('inicio', { ascending: false });
    erro(error); return (data ?? []).map(paraAg);
  },
  async mudarStatus(id, status) {
    if (status === 'cancelado') { erro((await sb().rpc('cancelar_agendamento', { p_id: id })).error); return; }
    const extra = status === 'concluido' ? await sb().from('agendamentos').select('preco').eq('id', id).single() : null;
    erro((await sb().from('agendamentos').update({ status, ...(extra?.data ? { valor_pago: extra.data.preco } : {}) }).eq('id', id)).error);
  },
  async bloquear(b) {
    erro((await sb().from('bloqueios').insert({ estabelecimento_id: b.estabelecimentoId, membro_id: b.membroId, inicio: b.inicio, fim: b.fim, motivo: b.motivo })).error);
  },

  async clientes(estId) {
    const { data, error } = await sb().from('clientes_estabelecimento').select('cliente_id, observacoes, perfis(nome, telefone, email)').eq('estabelecimento_id', estId);
    erro(error);
    const { data: ags } = await sb().from('agendamentos').select('cliente_id, inicio').eq('estabelecimento_id', estId).eq('status', 'concluido');
    const { data: fichas } = await sb().from('fichas').select('*').eq('estabelecimento_id', estId);
    return (data ?? []).map((r: Linha) => {
      const meus = (ags ?? []).filter((a: Linha) => a.cliente_id === r.cliente_id);
      const f = (fichas ?? []).find((x: Linha) => x.cliente_id === r.cliente_id);
      return {
        id: r.cliente_id, nome: r.perfis?.nome ?? 'Cliente', telefone: r.perfis?.telefone, email: r.perfis?.email, observacoes: r.observacoes ?? undefined,
        atendimentos: meus.length, ultimaVisita: meus.map((a: Linha) => a.inicio).sort().pop(),
        anamnese: f ? { respostas: f.respostas, preenchidaEm: f.preenchida_em } : undefined,
      };
    }).sort((a, b) => (b.ultimaVisita ?? '').localeCompare(a.ultimaVisita ?? ''));
  },
  async salvarObservacao(estId, clienteId, texto) {
    erro((await sb().from('clientes_estabelecimento').update({ observacoes: texto }).eq('estabelecimento_id', estId).eq('cliente_id', clienteId)).error);
  },
  async pacotesDoCliente(estId, clienteId) {
    const uid = clienteId ?? await meuId();
    const { data } = await sb().from('pacotes_cliente').select('*, pacotes!inner(nome, servico_id, estabelecimento_id)')
      .eq('cliente_id', uid).eq('pago', true).eq('pacotes.estabelecimento_id', estId);
    return (data ?? []).map(paraPacoteCliente);
  },
  async comprarPacote(_estId, pacoteId) {
    const { data, error } = await sb().rpc('comprar_pacote', { p_pacote: pacoteId });
    erro(error);
    const pc = data as Linha;
    const pix = await chamarPix({ pacote_cliente_id: pc.id });
    const { data: p } = await sb().from('pacotes').select('nome, servico_id').eq('id', pacoteId).single();
    return {
      pacote: paraPacoteCliente({ ...pc, pacotes: p }),
      pix: { agendamentoId: `pacote-${pc.id}`, valor: pix.valor, copiaECola: pix.copia_e_cola, expiraEm: pix.expira_em },
    };
  },
  async minhaFicha(estId) {
    const uid = await meuId();
    const { data } = await sb().from('fichas').select('*').eq('estabelecimento_id', estId).eq('cliente_id', uid).maybeSingle();
    return data ? { respostas: data.respostas, preenchidaEm: data.preenchida_em } : null;
  },
  async salvarFicha(estId, respostas) {
    const uid = await meuId();
    erro((await sb().from('fichas').upsert({ estabelecimento_id: estId, cliente_id: uid, respostas, preenchida_em: new Date().toISOString() })).error);
  },

  async gerarPix(agendamentoId): Promise<CobrancaPix> {
    const r = await chamarPix({ agendamento_id: agendamentoId });
    return { agendamentoId, valor: r.valor, copiaECola: r.copia_e_cola, expiraEm: r.expira_em };
  },
  async pagamentoConfirmado(agendamentoId) {
    if (agendamentoId.startsWith('pacote-')) {
      const { data } = await sb().from('pacotes_cliente').select('pago').eq('id', agendamentoId.slice(7)).maybeSingle();
      return !!data?.pago;
    }
    const { data } = await sb().from('agendamentos').select('status').eq('id', agendamentoId).maybeSingle();
    return data?.status === 'confirmado';
  },

  async salvarServico(s) {
    const linha = { estabelecimento_id: s.estabelecimentoId, nome: s.nome, categoria: s.categoria, duracao_min: s.duracaoMin, preco: s.preco, exige_sinal: s.exigeSinal, ativo: s.ativo };
    erro((s.id ? await sb().from('servicos').update(linha).eq('id', s.id) : await sb().from('servicos').insert(linha)).error);
  },
  async salvarMembro(m) {
    erro((await sb().from('membros').update({ nome: m.nome, comissao_pct: m.comissaoPct, atende: m.atende, ativo: m.ativo }).eq('id', m.id)).error);
    erro((await sb().from('membro_servicos').delete().eq('membro_id', m.id)).error);
    if (m.servicoIds.length) erro((await sb().from('membro_servicos').insert(m.servicoIds.map(servico_id => ({ membro_id: m.id, servico_id })))).error);
  },
  async convidarProfissional(estId, email, nome) {
    erro((await sb().from('membros').insert({ estabelecimento_id: estId, email_convite: email.trim().toLowerCase(), nome, papel: 'profissional' })).error);
  },
  async salvarExpediente(estId, h: HorarioFuncionamento[]) {
    erro((await sb().from('expediente').delete().eq('estabelecimento_id', estId)).error);
    if (h.length) erro((await sb().from('expediente').insert(h.map(x => ({
      estabelecimento_id: estId, dia_semana: x.diaSemana, abre: x.abre, fecha: x.fecha, pausa_inicio: x.pausaInicio || null, pausa_fim: x.pausaFim || null,
    })))).error);
  },
  async salvarPacote(p) {
    const linha = { estabelecimento_id: p.estabelecimentoId, nome: p.nome, servico_id: p.servicoId, sessoes: p.sessoes, preco: p.preco, validade_dias: p.validadeDias, ativo: p.ativo };
    erro((p.id ? await sb().from('pacotes').update(linha).eq('id', p.id) : await sb().from('pacotes').insert(linha)).error);
  },
  async salvarPerguntas(estId, perguntas) {
    erro((await sb().from('fichas_modelo').upsert({ estabelecimento_id: estId, perguntas })).error);
  },
  async salvarPromocao(p) {
    const linha = { estabelecimento_id: p.estabelecimentoId, titulo: p.titulo, descricao: p.descricao, valida_ate: p.validaAte ?? null };
    erro((p.id ? await sb().from('promocoes').update(linha).eq('id', p.id) : await sb().from('promocoes').insert(linha)).error);
  },
};

// Só para evitar aviso de import não usado em algumas plataformas
