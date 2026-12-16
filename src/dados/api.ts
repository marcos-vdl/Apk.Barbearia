import { MODO_DEMO } from '../config';
import type {
  Agendamento, Bloqueio, ClienteDoEstabelecimento, CobrancaPix, Estabelecimento, FichaPreenchida,
  FormaPagamento, HorarioFuncionamento, Membro, Pacote, PacoteDoCliente, Papel, PerguntaFicha,
  Promocao, Servico, StatusAgendamento, Usuario,
} from '../tipos';
import { apiDemo } from './demo';
import { apiSupabase } from './supabase';

// =============================================================
//  API: o resto do app só conversa com esta interface.
//  Sem chaves do Supabase, usa a versão de demonstração.
// =============================================================

export interface Vinculo {
  estabelecimento: Estabelecimento;
  papel: Papel;
  membroId?: string;
}

export interface NovoAgendamento {
  estabelecimentoId: string;
  servicoId: string;
  profissionalId: string;
  inicio: Date;
  pagamento: FormaPagamento;
  pacoteClienteId?: string;
}

export interface Api {
  // ---- conta ----
  usuarioAtual(): Promise<Usuario | null>;
  aoMudarSessao(cb: (u: Usuario | null) => void): () => void;
  entrar(email: string, senha: string): Promise<void>;
  cadastrar(nome: string, email: string, senha: string, telefone?: string): Promise<void>;
  entrarComProvedor(provedor: 'google' | 'apple'): Promise<void>;
  entrarDemo?(papel: Papel): Promise<void>;
  sair(): Promise<void>;

  // ---- estabelecimentos ----
  vinculos(userId: string): Promise<Vinculo[]>;
  buscarEstabelecimento(slug: string): Promise<Estabelecimento | null>;
  entrarComoCliente(estabelecimentoId: string): Promise<void>;
  criarEstabelecimento(dados: Pick<Estabelecimento, 'nome' | 'tipo' | 'cor' | 'slug'>): Promise<Estabelecimento>;
  salvarEstabelecimento(e: Estabelecimento): Promise<void>;

  // ---- catálogo ----
  servicos(estId: string): Promise<Servico[]>;
  profissionais(estId: string): Promise<Membro[]>;
  expediente(estId: string): Promise<HorarioFuncionamento[]>;
  promocoes(estId: string): Promise<Promocao[]>;
  pacotes(estId: string): Promise<Pacote[]>;
  perguntasFicha(estId: string): Promise<PerguntaFicha[]>;

  // ---- agenda ----
  agendamentosPeriodo(estId: string, de: Date, ate: Date, profissionalId?: string): Promise<Agendamento[]>;
  bloqueios(estId: string, de: Date, ate: Date): Promise<Bloqueio[]>;
  agendar(n: NovoAgendamento): Promise<Agendamento>;
  meusAgendamentos(estId: string): Promise<Agendamento[]>;
  mudarStatus(agendamentoId: string, status: StatusAgendamento): Promise<void>;
  bloquear(b: Omit<Bloqueio, 'id'>): Promise<void>;

  // ---- clientes, pacotes e ficha ----
  clientes(estId: string): Promise<ClienteDoEstabelecimento[]>;
  salvarObservacao(estId: string, clienteId: string, texto: string): Promise<void>;
  pacotesDoCliente(estId: string, clienteId?: string): Promise<PacoteDoCliente[]>;
  comprarPacote(estId: string, pacoteId: string): Promise<{ pacote: PacoteDoCliente; pix: CobrancaPix }>;
  minhaFicha(estId: string): Promise<FichaPreenchida | null>;
  salvarFicha(estId: string, respostas: Record<string, string>): Promise<void>;

  // ---- pagamento ----
  gerarPix(agendamentoId: string, valor: number): Promise<CobrancaPix>;
  pagamentoConfirmado(agendamentoId: string): Promise<boolean>;

  // ---- painel do dono ----
  salvarServico(s: Omit<Servico, 'id'> & { id?: string }): Promise<void>;
  salvarMembro(m: Membro): Promise<void>;
  convidarProfissional(estId: string, email: string, nome: string): Promise<void>;
  salvarExpediente(estId: string, h: HorarioFuncionamento[]): Promise<void>;
  salvarPacote(p: Omit<Pacote, 'id'> & { id?: string }): Promise<void>;
  salvarPerguntas(estId: string, perguntas: PerguntaFicha[]): Promise<void>;
  salvarPromocao(p: Omit<Promocao, 'id'> & { id?: string }): Promise<void>;
}

export const api: Api = MODO_DEMO ? apiDemo : apiSupabase;
