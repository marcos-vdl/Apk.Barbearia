import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Agendamento, Bloqueio, CobrancaPix, Estabelecimento, FichaPreenchida, HorarioFuncionamento, Membro,
  Pacote, PacoteDoCliente, Papel, PerguntaFicha, Promocao, Servico, Usuario,
} from '../tipos';
import type { Api, NovoAgendamento, Vinculo } from './api';
import { inicioDoDia, minutosDe, somarDias, somarMin } from './datas';

// =============================================================
//  MODO DEMONSTRAÇÃO
//  Três estabelecimentos de exemplo (barbearia, salão e estética),
//  guardados no aparelho. Serve para testar o app sem o Supabase.
// =============================================================

interface Banco {
  v: number;
  usuarioId: string | null;
  usuarios: (Usuario & { telefone?: string })[];
  estabelecimentos: Estabelecimento[];
  membros: Membro[];
  servicos: Servico[];
  expedientes: Record<string, HorarioFuncionamento[]>;
  bloqueios: Bloqueio[];
  agendamentos: Agendamento[];
  pacotes: Pacote[];
  pacotesCliente: PacoteDoCliente[];
  perguntas: Record<string, PerguntaFicha[]>;
  fichas: Record<string, FichaPreenchida>;
  observacoes: Record<string, string>;
  clientesEst: Record<string, string[]>;
  promocoes: Promocao[];
  pixGerado: Record<string, number>;   // agendamentoId -> quando o Pix foi gerado
}

const CHAVE = 'demo:banco:v1';
const VERSAO = 2;
let banco: Banco | null = null;
const ouvintes = new Set<(u: Usuario | null) => void>();

const id = () => Math.random().toString(36).slice(2, 10);
const esperar = (ms = 120) => new Promise(r => setTimeout(r, ms));

// ------------------------------------------------------------
//  Dados de exemplo
// ------------------------------------------------------------
function semente(): Banco {
  let s = 42;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hoje = inicioDoDia(new Date());

  const usuarios = [
    { id: 'u-cliente', nome: 'Lucas Ferreira', email: 'cliente@demo.app', telefone: '(62) 99999-0001' },
    { id: 'u-dono', nome: 'Marcos Dutra', email: 'dono@demo.app' },
    { id: 'u-prof', nome: 'Diego Santos', email: 'profissional@demo.app' },
  ];
  const homens = ['João Pedro', 'Marcos', 'André', 'Carlos', 'Felipe', 'Bruno', 'Gustavo', 'Rodrigo', 'Thiago', 'Leandro', 'Vinícius', 'Matheus', 'Henrique', 'Paulo', 'Eduardo', 'Ricardo', 'Fábio', 'Daniel', 'Igor', 'Caio'];
  const mulheres = ['Mariana', 'Beatriz', 'Camila', 'Fernanda', 'Juliana', 'Patrícia', 'Larissa', 'Aline', 'Renata', 'Vanessa', 'Gabriela', 'Letícia', 'Amanda', 'Natália', 'Carolina', 'Tatiane', 'Bianca', 'Priscila', 'Débora', 'Luana'];
  const sobrenomes = ['Silva', 'Lima', 'Souza', 'Rocha', 'Costa', 'Alves', 'Dias', 'Prado', 'Melo', 'Araújo', 'Ribeiro', 'Martins', 'Barbosa', 'Teixeira', 'Moura', 'Cardoso', 'Nunes', 'Freitas', 'Pires', 'Campos'];
  // 120 homens (c0–c119) e 120 mulheres (c120–c239), nomes combinados
  const combinar = (nomes: string[], desloc: number) => Array.from({ length: 120 }, (_, i) => `${nomes[i % 20]} ${sobrenomes[(Math.floor(i / 20) * 7 + i + desloc) % 20]}`);
  const outrosClientes = [...combinar(homens, 0), ...combinar(mulheres, 3)]
    .map((nome, i) => ({ id: `c${i}`, nome, email: `cliente${i}@exemplo.com`, telefone: `(62) 98${String(100 + i * 3).padStart(3, '0')}-${String(1000 + i * 113).slice(-4)}` }));

  const estabelecimentos: Estabelecimento[] = [
    { id: 'e1', slug: 'barbearia-2-0', nome: 'Barbearia 2.0', tipo: 'barbearia', cor: '#E3B12F', endereco: 'Av. Central, 120', telefone: '(62) 3333-1000', chavePix: 'pix@barbearia20.com.br', intervaloMin: 20, sinalPercentual: 30, assinaturaAtiva: true },
    { id: 'e2', slug: 'studio-bella', nome: 'Studio Bella', tipo: 'salao', cor: '#C2477A', endereco: 'Rua das Flores, 45', telefone: '(62) 3333-2000', chavePix: 'financeiro@studiobella.com.br', intervaloMin: 30, sinalPercentual: 30, assinaturaAtiva: true },
    { id: 'e3', slug: 'clinica-lume', nome: 'Clínica Lume', tipo: 'estetica', cor: '#4E9A86', endereco: 'Rua 7, 300 - sala 4', telefone: '(62) 3333-3000', chavePix: '12.345.678/0001-90', intervaloMin: 30, sinalPercentual: 30, assinaturaAtiva: true },
  ];

  const servicos: Servico[] = [];
  const sv = (est: string, nome: string, categoria: string, dur: number, preco: number, sinal = false) => {
    const x = { id: `s${servicos.length + 1}`, estabelecimentoId: est, nome, categoria, duracaoMin: dur, preco, exigeSinal: sinal, ativo: true };
    servicos.push(x);
    return x.id;
  };
  const corte = sv('e1', 'Corte', 'Cabelo', 40, 45), barba = sv('e1', 'Barba', 'Barba', 30, 35), combo = sv('e1', 'Corte + barba', 'Cabelo', 60, 70);
  const sobr = sv('e1', 'Sobrancelha', 'Rosto', 20, 15), pig = sv('e1', 'Pigmentação', 'Barba', 40, 50);
  const corteF = sv('e2', 'Corte feminino', 'Cabelo', 60, 90), escova = sv('e2', 'Escova', 'Cabelo', 45, 60);
  const color = sv('e2', 'Coloração', 'Química', 150, 220, true), prog = sv('e2', 'Progressiva', 'Química', 180, 280, true);
  const mani = sv('e2', 'Manicure', 'Unhas', 45, 40), pedi = sv('e2', 'Pedicure', 'Unhas', 50, 45), design = sv('e2', 'Design de sobrancelha', 'Rosto', 30, 45);
  const limpeza = sv('e3', 'Limpeza de pele', 'Facial', 90, 180), dren = sv('e3', 'Drenagem linfática', 'Corporal', 60, 120);
  const massagem = sv('e3', 'Massagem relaxante', 'Corporal', 60, 130), laser = sv('e3', 'Depilação a laser (axilas)', 'Depilação', 30, 90, true);
  const peeling = sv('e3', 'Peeling químico', 'Facial', 60, 220, true);

  const membros: Membro[] = [
    { id: 'm1', estabelecimentoId: 'e1', userId: 'u-dono', nome: 'Marcos', papel: 'dono', comissaoPct: 100, atende: true, servicoIds: [corte, barba, combo, sobr, pig], ativo: true },
    { id: 'm2', estabelecimentoId: 'e1', userId: 'u-rafael', nome: 'Rafael', papel: 'profissional', comissaoPct: 50, atende: true, servicoIds: [corte, barba, combo, sobr], ativo: true },
    { id: 'm3', estabelecimentoId: 'e1', userId: 'u-prof', nome: 'Diego', papel: 'profissional', comissaoPct: 50, atende: true, servicoIds: [corte, barba, combo, pig], ativo: true },
    { id: 'm4', estabelecimentoId: 'e2', userId: 'u-dono', nome: 'Marcos', papel: 'dono', comissaoPct: 100, atende: false, servicoIds: [], ativo: true },
    { id: 'm5', estabelecimentoId: 'e2', userId: 'u-ana', nome: 'Ana', papel: 'profissional', comissaoPct: 45, atende: true, servicoIds: [corteF, escova, color, prog], ativo: true },
    { id: 'm6', estabelecimentoId: 'e2', userId: 'u-julia', nome: 'Júlia', papel: 'profissional', comissaoPct: 45, atende: true, servicoIds: [mani, pedi, design, escova], ativo: true },
    { id: 'm7', estabelecimentoId: 'e3', userId: 'u-dono', nome: 'Marcos', papel: 'dono', comissaoPct: 100, atende: false, servicoIds: [], ativo: true },
    { id: 'm8', estabelecimentoId: 'e3', userId: 'u-carla', nome: 'Carla', papel: 'profissional', comissaoPct: 40, atende: true, servicoIds: [limpeza, peeling, laser], ativo: true },
    { id: 'm9', estabelecimentoId: 'e3', userId: 'u-bianca', nome: 'Bianca', papel: 'profissional', comissaoPct: 40, atende: true, servicoIds: [dren, massagem, limpeza], ativo: true },
  ];

  const semana = (abre: string, fecha: string, dias: number[], pausa?: [string, string]) =>
    dias.map(d => ({ diaSemana: d, abre, fecha, pausaInicio: pausa?.[0], pausaFim: pausa?.[1] }));
  const expedientes: Record<string, HorarioFuncionamento[]> = {
    e1: [...semana('09:00', '19:00', [2, 3, 4, 5], ['12:00', '13:00']), { diaSemana: 6, abre: '08:00', fecha: '14:00' }],
    e2: [...semana('09:00', '19:00', [2, 3, 4, 5, 6], ['12:30', '13:30'])],
    e3: [...semana('08:00', '18:00', [1, 2, 3, 4, 5], ['12:00', '13:00']), { diaSemana: 6, abre: '08:00', fecha: '12:00' }],
  };

  const todosClientes = [usuarios[0], ...outrosClientes];
  const clientesEst: Record<string, string[]> = {
    // barbearia: homens; salão: mulheres; estética: mulheres e alguns homens
    e1: ['u-cliente', ...Array.from({ length: 110 }, (_, i) => `c${i}`)],
    e2: ['u-cliente', ...Array.from({ length: 100 }, (_, i) => `c${120 + i}`)],
    e3: ['u-cliente', ...Array.from({ length: 50 }, (_, i) => `c${170 + i}`), ...Array.from({ length: 10 }, (_, i) => `c${i * 7}`)],
  };

  // Agendamentos dos últimos 48 dias (cobre o mês passado inteiro) e dos próximos 6.
  // Os 6 últimos clientes de cada lista só vieram há mais de 42 dias: aparecem como “sumidos”.
  const agendamentos: Agendamento[] = [];
  for (const est of estabelecimentos) {
    const profs = membros.filter(m => m.estabelecimentoId === est.id && m.atende);
    for (let d = -48; d <= 6; d++) {
      const dia = somarDias(hoje, d);
      const h = expedientes[est.id].find(e => e.diaSemana === dia.getDay());
      if (!h) continue;
      for (const p of profs) {
        let m = minutosDe(h.abre);
        while (m < minutosDe(h.fecha)) {
          const sid = p.servicoIds[Math.floor(rnd() * p.servicoIds.length)];
          const sv0 = servicos.find(x => x.id === sid)!;
          const fimMin = m + sv0.duracaoMin;
          if (fimMin > minutosDe(h.fecha)) break;
          const pausa = h.pausaInicio && m < minutosDe(h.pausaFim!) && fimMin > minutosDe(h.pausaInicio);
          const ocupacao = d < 0 ? 0.72 : d === 0 ? 0.6 : 0.35;
          if (!pausa && rnd() < ocupacao) {
            const todos = clientesEst[est.id].filter(c => c !== 'u-cliente');
            const listaCli = d < -42 ? todos : todos.slice(0, -6);
            const cliId = listaCli[Math.floor(rnd() * listaCli.length)];
            const cli = todosClientes.find(c => c.id === cliId)!;
            const inicio = somarMin(dia, m);
            const passado = inicio.getTime() < Date.now();
            const pag = rnd() < 0.55 ? 'pix' : 'local';
            agendamentos.push({
              id: id(), estabelecimentoId: est.id, clienteId: cli.id, clienteNome: cli.nome, profissionalId: p.id, profissionalNome: p.nome,
              servicoId: sv0.id, servicoNome: sv0.nome, inicio: inicio.toISOString(), fim: somarMin(dia, fimMin).toISOString(),
              status: passado ? (rnd() < 0.04 ? 'falta' : 'concluido') : 'confirmado', preco: sv0.preco,
              pagamento: pag, valorPago: passado || pag === 'pix' ? sv0.preco : 0, criadoEm: somarDias(inicio, -3).toISOString(),
            });
            m = fimMin;
          } else {
            m += est.intervaloMin;
          }
        }
      }
    }
  }
  // Próximos horários do cliente de demonstração
  const proximo = (est: string, prof: string, serv: string, diasFrente: number, hora: string, pag: 'pix' | 'local' | 'pacote', pacoteClienteId?: string) => {
    let dia = somarDias(hoje, diasFrente);
    while (!expedientes[est].some(e => e.diaSemana === dia.getDay())) dia = somarDias(dia, 1);
    const sv0 = servicos.find(x => x.id === serv)!, p = membros.find(x => x.id === prof)!;
    const inicio = somarMin(dia, minutosDe(hora)), fim = somarMin(inicio, sv0.duracaoMin);
    for (let i = agendamentos.length - 1; i >= 0; i--) {   // tira quem estava nesse horário
      const a = agendamentos[i];
      if (a.profissionalId === prof && new Date(a.inicio) < fim && new Date(a.fim) > inicio) agendamentos.splice(i, 1);
    }
    agendamentos.push({
      id: id(), estabelecimentoId: est, clienteId: 'u-cliente', clienteNome: 'Lucas Ferreira', profissionalId: prof, profissionalNome: p.nome,
      servicoId: serv, servicoNome: sv0.nome, inicio: inicio.toISOString(), fim: fim.toISOString(), status: 'confirmado', preco: sv0.preco,
      pagamento: pag, valorPago: pag === 'local' ? 0 : sv0.preco, pacoteClienteId, criadoEm: new Date().toISOString(),
    });
  };
  proximo('e1', 'm2', combo, 2, '14:20', 'pix');
  proximo('e3', 'm9', dren, 4, '10:00', 'pacote', 'pc1');
  // Histórico do cliente de demonstração (para "o de sempre")
  for (let k = 1; k <= 4; k++) {
    const dia = somarDias(hoje, -14 * k);
    const inicio = somarMin(dia, 15 * 60);
    agendamentos.push({
      id: id(), estabelecimentoId: 'e1', clienteId: 'u-cliente', clienteNome: 'Lucas Ferreira', profissionalId: 'm2', profissionalNome: 'Rafael',
      servicoId: combo, servicoNome: 'Corte + barba', inicio: inicio.toISOString(), fim: somarMin(inicio, 60).toISOString(),
      status: 'concluido', preco: 70, pagamento: 'pix', valorPago: 70, criadoEm: somarDias(inicio, -2).toISOString(),
    });
  }

  const pacotes: Pacote[] = [
    { id: 'p1', estabelecimentoId: 'e1', nome: 'Plano mensal: 4 cortes', servicoId: corte, sessoes: 4, preco: 150, validadeDias: 35, ativo: true },
    { id: 'p2', estabelecimentoId: 'e2', nome: '4 escovas', servicoId: escova, sessoes: 4, preco: 200, validadeDias: 60, ativo: true },
    { id: 'p3', estabelecimentoId: 'e3', nome: '10 sessões de drenagem', servicoId: dren, sessoes: 10, preco: 1000, validadeDias: 120, ativo: true },
    { id: 'p4', estabelecimentoId: 'e3', nome: '4 limpezas de pele', servicoId: limpeza, sessoes: 4, preco: 640, validadeDias: 180, ativo: true },
  ];
  const pacotesCliente: PacoteDoCliente[] = [
    { id: 'pc1', pacoteId: 'p3', nome: '10 sessões de drenagem', servicoId: dren, clienteId: 'u-cliente', sessoesTotal: 10, sessoesRestantes: 6, validade: somarDias(hoje, 80).toISOString() },
  ];

  const perguntas: Record<string, PerguntaFicha[]> = {
    e1: [],
    e2: [
      { id: 'q1', texto: 'Tem alergia a algum produto químico?', tipo: 'sim_nao' },
      { id: 'q2', texto: 'Fez química no cabelo nos últimos 3 meses? Qual?', tipo: 'texto' },
    ],
    e3: [
      { id: 'q1', texto: 'Tem alguma alergia? Qual?', tipo: 'texto' },
      { id: 'q2', texto: 'Está grávida ou amamentando?', tipo: 'sim_nao' },
      { id: 'q3', texto: 'Usa ácidos ou retinol na pele?', tipo: 'sim_nao' },
      { id: 'q4', texto: 'Toma algum medicamento contínuo?', tipo: 'texto' },
      { id: 'q5', texto: 'Tem problemas de circulação ou pressão?', tipo: 'sim_nao' },
    ],
  };

  const promocoes: Promocao[] = [
    { id: 'pr1', estabelecimentoId: 'e1', titulo: 'Terça e quarta: 20% no corte', descricao: 'Agende pelo app até as 16h.' },
    { id: 'pr2', estabelecimentoId: 'e2', titulo: 'Escova + hidratação por R$ 99', descricao: 'Válido de segunda a quinta.' },
    { id: 'pr3', estabelecimentoId: 'e3', titulo: 'Avaliação facial gratuita', descricao: 'Na primeira visita, com qualquer procedimento.' },
  ];

  return {
    v: VERSAO, usuarioId: null, usuarios: [...usuarios, ...outrosClientes], estabelecimentos, membros, servicos, expedientes,
    bloqueios: [], agendamentos, pacotes, pacotesCliente, perguntas,
    fichas: { 'e3:u-cliente': { respostas: { q1: 'Não', q2: 'Não', q3: 'Não', q4: 'Não', q5: 'Não' }, preenchidaEm: somarDias(hoje, -30).toISOString() } },
    observacoes: { 'e1:c2': 'Gosta de máquina 2 nas laterais.', 'e1:u-cliente': 'Prefere tesoura em cima.' },
    clientesEst, promocoes, pixGerado: {},
  };
}

// ------------------------------------------------------------
//  Persistência
// ------------------------------------------------------------
async function db(): Promise<Banco> {
  if (banco) return banco;
  try {
    const t = await AsyncStorage.getItem(CHAVE);
    const b = t ? JSON.parse(t) as Banco : null;
    banco = b && b.v === VERSAO ? b : semente();
  } catch {
    banco = semente();
  }
  return banco;
}
async function gravar() {
  if (!banco) return;
  try { await AsyncStorage.setItem(CHAVE, JSON.stringify(banco)); } catch { /* sem espaço: segue em memória */ }
}
const eu = async () => {
  const b = await db();
  const u = b.usuarios.find(x => x.id === b.usuarioId);
  if (!u) throw new Error('Entre na sua conta primeiro.');
  return u;
};
const avisar = (u: Usuario | null) => ouvintes.forEach(f => f(u));
const noPeriodo = (iso: string, de: Date, ate: Date) => { const t = new Date(iso).getTime(); return t >= de.getTime() && t < ate.getTime(); };

// Limpa reservas de Pix que passaram de 15 min sem pagar.
function expirarReservas(b: Banco) {
  const limite = Date.now() - 15 * 60000;
  for (const a of b.agendamentos) {
    if (a.status === 'reservado' && new Date(a.criadoEm).getTime() < limite) a.status = 'cancelado';
  }
}

// ------------------------------------------------------------
//  Implementação
// ------------------------------------------------------------
export const apiDemo: Api = {
  async usuarioAtual() {
    const b = await db();
    return b.usuarios.find(x => x.id === b.usuarioId) ?? null;
  },
  aoMudarSessao(cb) { ouvintes.add(cb); return () => { ouvintes.delete(cb); }; },

  async entrar(email) {
    const b = await db();
    const u = b.usuarios.find(x => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u) throw new Error('No modo demonstração use os botões de acesso rápido, ou cliente@demo.app, dono@demo.app, profissional@demo.app.');
    b.usuarioId = u.id; await gravar(); avisar(u);
  },
  async cadastrar(nome, email, _senha, telefone) {
    const b = await db();
    if (b.usuarios.some(x => x.email.toLowerCase() === email.toLowerCase())) throw new Error('Esse e-mail já tem conta.');
    const u = { id: id(), nome, email, telefone };
    b.usuarios.push(u); b.usuarioId = u.id; await gravar(); avisar(u);
  },
  async entrarComProvedor() { await apiDemo.entrarDemo!('cliente'); },
  async entrarDemo(papel: Papel) {
    const b = await db();
    b.usuarioId = papel === 'dono' ? 'u-dono' : papel === 'profissional' ? 'u-prof' : 'u-cliente';
    await gravar(); avisar(b.usuarios.find(x => x.id === b.usuarioId)!);
  },
  async sair() { const b = await db(); b.usuarioId = null; await gravar(); avisar(null); },

  async vinculos(userId) {
    const b = await db();
    const v: Vinculo[] = b.membros.filter(m => m.userId === userId && m.ativo)
      .map(m => ({ estabelecimento: b.estabelecimentos.find(e => e.id === m.estabelecimentoId)!, papel: m.papel, membroId: m.id }));
    for (const [estId, lista] of Object.entries(b.clientesEst)) {
      if (lista.includes(userId) && !v.some(x => x.estabelecimento.id === estId)) {
        v.push({ estabelecimento: b.estabelecimentos.find(e => e.id === estId)!, papel: 'cliente' });
      }
    }
    return v;
  },
  async buscarEstabelecimento(slug) {
    const b = await db();
    const s = slug.trim().toLowerCase().replace(/^.*\/e\//, '');
    return b.estabelecimentos.find(e => e.slug === s || e.nome.toLowerCase() === s) ?? null;
  },
  async entrarComoCliente(estId) {
    const b = await db(); const u = await eu();
    b.clientesEst[estId] = b.clientesEst[estId] ?? [];
    if (!b.clientesEst[estId].includes(u.id)) b.clientesEst[estId].push(u.id);
    await gravar();
  },
  async criarEstabelecimento(dados) {
    const b = await db(); const u = await eu();
    if (b.estabelecimentos.some(e => e.slug === dados.slug)) throw new Error('Esse link já está em uso. Escolha outro.');
    const e: Estabelecimento = { ...dados, id: id(), intervaloMin: 30, sinalPercentual: 30, assinaturaAtiva: true };
    b.estabelecimentos.push(e);
    b.membros.push({ id: id(), estabelecimentoId: e.id, userId: u.id, nome: u.nome.split(' ')[0], papel: 'dono', comissaoPct: 100, atende: true, servicoIds: [], ativo: true });
    b.expedientes[e.id] = [1, 2, 3, 4, 5].map(d => ({ diaSemana: d, abre: '09:00', fecha: '18:00', pausaInicio: '12:00', pausaFim: '13:00' }));
    b.perguntas[e.id] = [];
    await gravar();
    return e;
  },
  async salvarEstabelecimento(e) {
    const b = await db(); const i = b.estabelecimentos.findIndex(x => x.id === e.id);
    if (i >= 0) b.estabelecimentos[i] = e; await gravar();
  },

  async servicos(estId) { await esperar(); return (await db()).servicos.filter(s => s.estabelecimentoId === estId); },
  async profissionais(estId) { return (await db()).membros.filter(m => m.estabelecimentoId === estId && m.ativo); },
  async expediente(estId) { return (await db()).expedientes[estId] ?? []; },
  async promocoes(estId) { return (await db()).promocoes.filter(p => p.estabelecimentoId === estId); },
  async pacotes(estId) { return (await db()).pacotes.filter(p => p.estabelecimentoId === estId); },
  async perguntasFicha(estId) { return (await db()).perguntas[estId] ?? []; },

  async agendamentosPeriodo(estId, de, ate, profissionalId) {
    const b = await db(); expirarReservas(b);
    return b.agendamentos
      .filter(a => a.estabelecimentoId === estId && noPeriodo(a.inicio, de, ate) && (!profissionalId || a.profissionalId === profissionalId))
      .sort((x, y) => x.inicio.localeCompare(y.inicio));
  },
  async bloqueios(estId, de, ate) {
    return (await db()).bloqueios.filter(x => x.estabelecimentoId === estId && new Date(x.fim) > de && new Date(x.inicio) < ate);
  },
  async agendar(n: NovoAgendamento) {
    const b = await db(); const u = await eu(); expirarReservas(b);
    const sv = b.servicos.find(s => s.id === n.servicoId)!;
    const prof = b.membros.find(m => m.id === n.profissionalId)!;
    const fim = somarMin(n.inicio, sv.duracaoMin);
    const choque = b.agendamentos.some(a => a.profissionalId === prof.id && ['reservado', 'confirmado', 'concluido'].includes(a.status)
      && new Date(a.inicio) < fim && new Date(a.fim) > n.inicio)
      || b.bloqueios.some(x => x.membroId === prof.id && new Date(x.inicio) < fim && new Date(x.fim) > n.inicio);
    if (choque) throw new Error('Alguém acabou de pegar esse horário. Escolha outro.');
    let valorPago = 0;
    if (n.pagamento === 'pacote') {
      const pc = b.pacotesCliente.find(p => p.id === n.pacoteClienteId);
      if (!pc || pc.sessoesRestantes <= 0) throw new Error('Esse pacote não tem sessões disponíveis.');
      pc.sessoesRestantes -= 1; valorPago = sv.preco;
    }
    const ag: Agendamento = {
      id: id(), estabelecimentoId: n.estabelecimentoId, clienteId: u.id, clienteNome: u.nome, profissionalId: prof.id, profissionalNome: prof.nome,
      servicoId: sv.id, servicoNome: sv.nome, inicio: n.inicio.toISOString(), fim: fim.toISOString(),
      status: n.pagamento === 'pix' || n.pagamento === 'sinal' ? 'reservado' : 'confirmado',
      preco: sv.preco, pagamento: n.pagamento, valorPago, pacoteClienteId: n.pacoteClienteId, criadoEm: new Date().toISOString(),
    };
    b.agendamentos.push(ag);
    b.clientesEst[n.estabelecimentoId] = b.clientesEst[n.estabelecimentoId] ?? [];
    if (!b.clientesEst[n.estabelecimentoId].includes(u.id)) b.clientesEst[n.estabelecimentoId].push(u.id);
    await gravar();
    return ag;
  },
  async meusAgendamentos(estId) {
    const b = await db(); const u = await eu(); expirarReservas(b);
    return b.agendamentos.filter(a => a.estabelecimentoId === estId && a.clienteId === u.id).sort((x, y) => y.inicio.localeCompare(x.inicio));
  },
  async mudarStatus(agId, status) {
    const b = await db(); const a = b.agendamentos.find(x => x.id === agId); if (!a) return;
    if (status === 'cancelado' && a.pagamento === 'pacote' && a.pacoteClienteId) {
      const pc = b.pacotesCliente.find(p => p.id === a.pacoteClienteId); if (pc) pc.sessoesRestantes += 1;
    }
    if (status === 'concluido' && a.valorPago < a.preco) a.valorPago = a.preco;
    a.status = status; await gravar();
  },
  async bloquear(x) { const b = await db(); b.bloqueios.push({ ...x, id: id() }); await gravar(); },

  async clientes(estId) {
    const b = await db();
    return (b.clientesEst[estId] ?? []).map(cid => {
      const u = b.usuarios.find(x => x.id === cid)!;
      const ags = b.agendamentos.filter(a => a.estabelecimentoId === estId && a.clienteId === cid && a.status === 'concluido');
      const ultima = ags.map(a => a.inicio).sort().pop();
      return { id: u.id, nome: u.nome, telefone: u.telefone, email: u.email, atendimentos: ags.length, ultimaVisita: ultima,
        observacoes: b.observacoes[`${estId}:${cid}`], anamnese: b.fichas[`${estId}:${cid}`] };
    }).sort((x, y) => (y.ultimaVisita ?? '').localeCompare(x.ultimaVisita ?? ''));
  },
  async salvarObservacao(estId, clienteId, texto) { const b = await db(); b.observacoes[`${estId}:${clienteId}`] = texto; await gravar(); },
  async pacotesDoCliente(estId, clienteId) {
    const b = await db(); const cid = clienteId ?? (await eu()).id;
    const ids = b.pacotes.filter(p => p.estabelecimentoId === estId).map(p => p.id);
    return b.pacotesCliente.filter(p => p.clienteId === cid && ids.includes(p.pacoteId));
  },
  async comprarPacote(estId, pacoteId) {
    const b = await db(); const u = await eu();
    const p = b.pacotes.find(x => x.id === pacoteId)!;
    const pc: PacoteDoCliente = { id: id(), pacoteId, nome: p.nome, servicoId: p.servicoId, clienteId: u.id, sessoesTotal: p.sessoes, sessoesRestantes: p.sessoes, validade: somarDias(new Date(), p.validadeDias).toISOString() };
    b.pacotesCliente.push(pc); await gravar();
    return { pacote: pc, pix: pixFalso(`pacote-${pc.id}`, p.preco) };
  },
  async minhaFicha(estId) { const b = await db(); const u = await eu(); return b.fichas[`${estId}:${u.id}`] ?? null; },
  async salvarFicha(estId, respostas) {
    const b = await db(); const u = await eu();
    b.fichas[`${estId}:${u.id}`] = { respostas, preenchidaEm: new Date().toISOString() }; await gravar();
  },

  async gerarPix(agId, valor) {
    const b = await db(); b.pixGerado[agId] = Date.now(); await gravar();
    return pixFalso(agId, valor);
  },
  // Na demonstração, o "banco" confirma o Pix 8 segundos depois de gerado.
  async pagamentoConfirmado(agId) {
    const b = await db(); const t = b.pixGerado[agId];
    const a = b.agendamentos.find(x => x.id === agId);
    if (!a) return false;
    if (a.status === 'confirmado') return true;
    if (t && Date.now() - t > 8000) {
      a.status = 'confirmado';
      a.valorPago = a.pagamento === 'sinal' ? Math.round(a.preco * 0.3) : a.preco;
      await gravar(); return true;
    }
    return false;
  },

  async salvarServico(s) {
    const b = await db();
    if (s.id) { const i = b.servicos.findIndex(x => x.id === s.id); if (i >= 0) b.servicos[i] = s as Servico; }
    else b.servicos.push({ ...s, id: id() });
    await gravar();
  },
  async salvarMembro(m) { const b = await db(); const i = b.membros.findIndex(x => x.id === m.id); if (i >= 0) b.membros[i] = m; await gravar(); },
  async convidarProfissional(estId, email, nome) {
    const b = await db();
    b.membros.push({ id: id(), estabelecimentoId: estId, userId: `convite:${email}`, nome, papel: 'profissional', comissaoPct: 50, atende: true, servicoIds: [], ativo: true });
    await gravar();
  },
  async salvarExpediente(estId, h) { const b = await db(); b.expedientes[estId] = h; await gravar(); },
  async salvarPacote(p) {
    const b = await db();
    if (p.id) { const i = b.pacotes.findIndex(x => x.id === p.id); if (i >= 0) b.pacotes[i] = p as Pacote; }
    else b.pacotes.push({ ...p, id: id() });
    await gravar();
  },
  async salvarPerguntas(estId, perguntas) { const b = await db(); b.perguntas[estId] = perguntas; await gravar(); },
  async salvarPromocao(p) {
    const b = await db();
    if (p.id) { const i = b.promocoes.findIndex(x => x.id === p.id); if (i >= 0) b.promocoes[i] = p as Promocao; }
    else b.promocoes.push({ ...p, id: id() });
    await gravar();
  },
};

function pixFalso(ref: string, valor: number): CobrancaPix {
  const v = valor.toFixed(2);
  return {
    agendamentoId: ref,
    valor,
    copiaECola: `00020126580014BR.GOV.BCB.PIX0136demo-${ref}520400005303986540${v.length}${v}5802BR5915AGENDA DEMO6007GOIANIA62070503***6304DEMO`,
    expiraEm: somarMin(new Date(), 15).toISOString(),
  };
}

// Para a tela de ajustes da demonstração: volta tudo ao começo.
export async function reiniciarDemo() {
  banco = semente();
  await gravar();
  avisar(null);
}
