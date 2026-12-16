import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { proximasVagas, profissionaisDoServico, type FiltroHorario } from '@/src/dados/agenda';
import { api } from '@/src/dados/api';
import { descreverFiltro, interpretar } from '@/src/dados/conversa';
import { DIAS_CURTOS, ddmm, dinheiro, hhmm, inicioDoDia, mesmoDia, nomeDoDia, somarDias } from '@/src/dados/datas';
import type { Vaga } from '@/src/dados/horarios';
import { agendarLembretes } from '@/src/lembretes';
import { useEstabelecimento } from '@/src/sessao';
import { FONTES, useTema } from '@/src/tema';
import type { Agendamento, FormaPagamento, Membro, PacoteDoCliente, Servico } from '@/src/tipos';
import { Botao, BotaoIcone, Carregando, Icone } from '@/src/ui';

// =============================================================
//  AGENDAR CONVERSANDO
//  O app pergunta; o cliente toca nas opções (ou escreve do jeito dele).
// =============================================================

type Msg = { de: 'bot' | 'eu'; texto: string };
type Etapa = 'servico' | 'profissional' | 'horario' | 'dia' | 'pagamento' | 'pronto';
type Opcao = { texto: string; icone?: React.ComponentProps<typeof Icone>['nome']; acao: () => void };

export default function Agendar() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const params = useLocalSearchParams<{ servico?: string }>();
  const rolagem = useRef<ScrollView>(null);

  const [base, setBase] = useState<{ servicos: Servico[]; profs: Membro[]; pacotes: PacoteDoCliente[]; ultimo?: Agendamento } | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [etapa, setEtapa] = useState<Etapa>('servico');
  const [servico, setServico] = useState<Servico | null>(null);
  const [prof, setProf] = useState<Membro | 'tanto_faz' | null>(null);
  const [filtro, setFiltro] = useState<FiltroHorario>({});
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [vaga, setVaga] = useState<Vaga | null>(null);
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [feito, setFeito] = useState<Agendamento | null>(null);

  const bot = (t: string) => setMsgs(m => [...m, { de: 'bot', texto: t }]);
  const eu = (t: string) => setMsgs(m => [...m, { de: 'eu', texto: t }]);

  // ---- carregar e começar ----
  const comecar = useCallback(async () => {
    const [servicos, profs, pacotes, meus] = await Promise.all([
      api.servicos(est.id), api.profissionais(est.id), api.pacotesDoCliente(est.id), api.meusAgendamentos(est.id),
    ]);
    const ultimo = meus.find(a => a.status === 'concluido');
    const b = { servicos: servicos.filter(s => s.ativo), profs, pacotes, ultimo };
    setBase(b);
    setMsgs([{ de: 'bot', texto: `Oi! ${vocab.saudacao}` }, { de: 'bot', texto: 'Toque numa opção aqui embaixo ou escreva do seu jeito, por exemplo: “amanhã depois das 18h”.' }]);
    setEtapa('servico'); setServico(null); setProf(null); setFiltro({}); setVaga(null); setFeito(null); setVagas([]);
    const pre = b.servicos.find(s => s.id === params.servico);
    if (pre) escolherServico(pre, b);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [est.id, params.servico]);

  useEffect(() => { comecar(); }, [comecar]);
  useEffect(() => { setTimeout(() => rolagem.current?.scrollToEnd({ animated: true }), 60); }, [msgs, etapa, vagas]);

  // ---- etapas ----
  function escolherServico(s: Servico, b = base!, p: Membro | 'tanto_faz' | null = null, f: FiltroHorario = filtro) {
    eu(s.nome); setServico(s);
    const quem = profissionaisDoServico(b.profs, s.id);
    if (p) return escolherProf(p, s, f, true);
    if (quem.length <= 1) return escolherProf(quem[0] ?? 'tanto_faz', s, f, true);
    bot(`Com quem? (${quem.length} ${vocab.profissionais.toLowerCase()} fazem ${s.nome.toLowerCase()})`);
    setEtapa('profissional');
  }

  async function escolherProf(p: Membro | 'tanto_faz', s = servico!, f: FiltroHorario = filtro, silencioso = false) {
    setProf(p);
    if (!silencioso || p !== 'tanto_faz') eu(p === 'tanto_faz' ? 'Tanto faz' : `Com ${p.nome}`);
    await buscarHorarios(s, p, f);
  }

  async function buscarHorarios(s: Servico, p: Membro | 'tanto_faz', f: FiltroHorario) {
    setOcupado(true); setEtapa('horario');
    try {
      const profId = p === 'tanto_faz' ? null : p.id;
      let v = await proximasVagas(est, s, profId, f, f.dia ? 8 : 4);
      if (!v.length && (f.dia || f.depoisDe !== undefined || f.antesDe !== undefined)) {
        // Tenta o mais perto do pedido: mesmo dia em outra hora → mesma faixa em outros dias → qualquer um
        const alvo = f.depoisDe ?? f.antesDe ?? 12 * 60;
        const perto = (x: Vaga) => Math.abs(x.inicio.getHours() * 60 + x.inicio.getMinutes() - alvo);
        if (f.dia && (f.depoisDe !== undefined || f.antesDe !== undefined)) v = (await proximasVagas(est, s, profId, { dia: f.dia }, 40)).sort((x, y) => perto(x) - perto(y)).slice(0, 4).sort((x, y) => +x.inicio - +y.inicio);
        if (!v.length && f.dia && (f.depoisDe !== undefined || f.antesDe !== undefined)) v = await proximasVagas(est, s, profId, { depoisDe: f.depoisDe, antesDe: f.antesDe }, 4);
        if (!v.length) v = await proximasVagas(est, s, profId, {}, 4);
        bot(`Não tenho horário ${descreverFiltro(f)}. ${v.length ? 'Os mais perto disso:' : 'Não achei nada nas próximas 3 semanas.'}`);
      } else {
        const quando = v.length && v.every(x => x.inicio.toDateString() === v[0].inicio.toDateString()) ? `${nomeDoDia(v[0].inicio).toLowerCase()}` : '';
        bot(v.length ? `Tenho estes horários livres${quando ? ' ' + quando : ''}:` : 'Não achei horário livre nas próximas 3 semanas. Fale com o estabelecimento.');
      }
      setVagas(v);
    } finally { setOcupado(false); }
  }

  async function verDia(dia: Date) {
    eu(`${nomeDoDia(dia)}, ${ddmm(dia)}`);
    const f = { ...filtro, dia }; setFiltro(f);
    await buscarHorarios(servico!, prof!, f);
  }

  function escolherVaga(v: Vaga) {
    setVaga(v);
    eu(`${nomeDoDia(v.inicio)}, ${hhmm(v.inicio)}`);
    const nomeProf = base!.profs.find(x => x.id === v.profissionalId)?.nome ?? '';
    bot(`Fechado: ${servico!.nome} com ${nomeProf}, ${nomeDoDia(v.inicio).toLowerCase()} (${ddmm(v.inicio)}) às ${hhmm(v.inicio)}. Como prefere pagar?`);
    setEtapa('pagamento');
  }

  async function confirmar(pagamento: FormaPagamento, pacoteClienteId?: string) {
    if (!vaga || !servico) return;
    setOcupado(true);
    try {
      const ag = await api.agendar({ estabelecimentoId: est.id, servicoId: servico.id, profissionalId: vaga.profissionalId, inicio: vaga.inicio, pagamento, pacoteClienteId });
      await agendarLembretes(ag, est.nome).catch(() => {});
      if (pagamento === 'pix' || pagamento === 'sinal') {
        router.push({ pathname: '/(cliente)/pagamento', params: { id: ag.id } });
        return;
      }
      eu(pagamento === 'pacote' ? 'Usar meu pacote' : 'Pago lá');
      bot('Pronto, está marcado! Vou te lembrar um dia antes e uma hora antes.');
      setFeito(ag); setEtapa('pronto');
    } catch (e) {
      bot(e instanceof Error ? e.message : 'Não consegui marcar. Tente outro horário.');
      await buscarHorarios(servico, prof ?? 'tanto_faz', filtro);
    } finally { setOcupado(false); }
  }

  // ---- texto livre ----
  async function enviarTexto() {
    const t = texto.trim();
    if (!t || !base) return;
    setTexto('');
    eu(t);
    const r = interpretar(t, base.servicos, base.profs);
    if (!r.entendeuAlgo) { bot('Não entendi bem. Toque numa das opções aqui embaixo.'); return; }
    const f = { ...filtro, ...r.filtro }; setFiltro(f);
    const s = r.servico ?? servico;
    if (!s) { bot(`Anotado. E qual ${vocab.servico.toLowerCase()}?`); setEtapa('servico'); return; }
    if (r.servico && r.servico.id !== servico?.id) { setServico(s); }
    const p = r.profissional ?? prof;
    if (!p) {
      const quem = profissionaisDoServico(base.profs, s.id);
      if (quem.length > 1) { setServico(s); bot(`${s.nome}, certo. Com quem?`); setEtapa('profissional'); return; }
      setProf(quem[0] ?? 'tanto_faz');
      return buscarHorarios(s, quem[0] ?? 'tanto_faz', f);
    }
    setServico(s); setProf(p);
    return buscarHorarios(s, p, f);
  }

  if (!base) return <Carregando />;

  // ---- opções da etapa ----
  const opcoes: Opcao[] = [];
  if (etapa === 'servico') {
    const u = base.ultimo;
    const sU = u && base.servicos.find(s => s.id === u.servicoId);
    const pU = u && base.profs.find(p => p.id === u.profissionalId);
    if (sU && pU) opcoes.push({ texto: `${vocab.oDeSempre}: ${sU.nome} com ${pU.nome}`, icone: 'repeat', acao: () => escolherServico(sU, base, pU) });
    base.servicos.slice(0, 8).forEach(s => opcoes.push({ texto: s.nome, acao: () => escolherServico(s) }));
  } else if (etapa === 'profissional' && servico) {
    profissionaisDoServico(base.profs, servico.id).forEach(p => opcoes.push({ texto: p.nome, acao: () => escolherProf(p) }));
    opcoes.push({ texto: 'Tanto faz', icone: 'shuffle', acao: () => escolherProf('tanto_faz') });
  } else if (etapa === 'horario' && !ocupado) {
    vagas.forEach(v => opcoes.push({ texto: `${filtro.dia && mesmoDia(filtro.dia, v.inicio) ? '' : nomeDoDia(v.inicio) + ' '}${hhmm(v.inicio)}`, acao: () => escolherVaga(v) }));
    opcoes.push({ texto: 'Outro dia', icone: 'calendar', acao: () => { eu('Outro dia'); bot('Qual dia fica melhor?'); setEtapa('dia'); } });
    opcoes.push({ texto: 'Ver todos os horários', icone: 'grid', acao: () => router.push({ pathname: '/(cliente)/grade', params: { servico: servico!.id } }) });
  } else if (etapa === 'dia') {
    const hoje = inicioDoDia(new Date());
    for (let i = 0; i < 10 && opcoes.length < 7; i++) {
      const d = somarDias(hoje, i);
      opcoes.push({ texto: i < 2 ? nomeDoDia(d) : `${DIAS_CURTOS[d.getDay()]} ${ddmm(d)}`, acao: () => verDia(d) });
    }
  } else if (etapa === 'pagamento' && servico) {
    const pc = base.pacotes.find(p => p.servicoId === servico.id && p.sessoesRestantes > 0);
    if (pc) opcoes.push({ texto: `Usar pacote (faltam ${pc.sessoesRestantes})`, icone: 'package', acao: () => confirmar('pacote', pc.id) });
    if (servico.exigeSinal) {
      opcoes.push({ texto: `Sinal de ${dinheiro(Math.round(servico.preco * est.sinalPercentual) / 100)} no Pix`, icone: 'zap', acao: () => confirmar('sinal') });
      opcoes.push({ texto: `Tudo no Pix (${dinheiro(servico.preco)})`, acao: () => confirmar('pix') });
    } else {
      opcoes.push({ texto: `Pix agora (${dinheiro(servico.preco)})`, icone: 'zap', acao: () => confirmar('pix') });
      opcoes.push({ texto: 'Pagar no local', acao: () => confirmar('local') });
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: cores.fundo }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: cores.borda }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' }}>
            <Icone nome="scissors" tamanho={18} cor={cores.sobrePrimaria} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: FONTES.textoForte, fontSize: 16, color: cores.texto }}>{est.nome}</Text>
            <Text style={{ fontFamily: FONTES.textoMedio, fontSize: 12, color: cores.sucesso }}>responde na hora</Text>
          </View>
          <BotaoIcone icone="rotate-ccw" rotulo="Recomeçar" onPress={comecar} />
        </View>

        <ScrollView ref={rolagem} contentContainerStyle={{ padding: 16, gap: 10, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          {msgs.map((m, i) => (
            <View key={i} style={{ flexDirection: 'row', justifyContent: m.de === 'eu' ? 'flex-end' : 'flex-start' }}>
              <View style={{
                maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10,
                backgroundColor: m.de === 'eu' ? cores.primaria : cores.superficie,
                borderWidth: m.de === 'eu' ? 0 : 1, borderColor: cores.borda,
                borderRadius: 18, borderBottomRightRadius: m.de === 'eu' ? 4 : 18, borderBottomLeftRadius: m.de === 'eu' ? 18 : 4,
              }}>
                <Text style={{ fontFamily: m.de === 'eu' ? FONTES.textoSemi : FONTES.texto, fontSize: 15, lineHeight: 21, color: m.de === 'eu' ? cores.sobrePrimaria : cores.texto }}>{m.texto}</Text>
              </View>
            </View>
          ))}
          {ocupado ? <Text style={{ fontFamily: FONTES.texto, color: cores.textoSuave }}>procurando horários…</Text> : null}
          {feito ? (
            <View style={{ gap: 10, marginTop: 6 }}>
              <Botao titulo="Ver meus horários" onPress={() => router.replace('/(cliente)/horarios')} />
              <Botao titulo="Marcar outro" variante="secundaria" onPress={comecar} />
            </View>
          ) : null}
        </ScrollView>

        {opcoes.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 8, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
            {opcoes.map((o, i) => (
              <Pressable key={`${i}-${o.texto}`} accessibilityRole="button" onPress={o.acao} disabled={ocupado}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 99, borderWidth: 1, borderColor: cores.primaria, backgroundColor: cores.primariaSuave, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed || ocupado ? 0.7 : 1 })}>
                {o.icone ? <Icone nome={o.icone} tamanho={15} cor={cores.primariaTexto} /> : null}
                <Text style={{ fontFamily: FONTES.textoSemi, fontSize: 14, color: cores.primariaTexto }}>{o.texto}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {etapa !== 'pronto' ? (
          <View style={{ flexDirection: 'row', gap: 8, padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
            <TextInput
              value={texto} onChangeText={setTexto} onSubmitEditing={enviarTexto} returnKeyType="send"
              placeholder="Ex: amanhã às 18h" placeholderTextColor={cores.textoFraco} accessibilityLabel="Mensagem"
              style={{ flex: 1, minHeight: 48, borderRadius: 99, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie, color: cores.texto, paddingHorizontal: 18, fontFamily: FONTES.texto, fontSize: 16 }}
            />
            <Pressable accessibilityRole="button" accessibilityLabel="Enviar" onPress={enviarTexto}
              style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome="send" tamanho={20} cor={cores.sobrePrimaria} />
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// usado pela grade
