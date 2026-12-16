// Tipos compartilhados por todo o app (espelham as tabelas do Supabase).

export type TipoEstabelecimento = 'barbearia' | 'salao' | 'estetica';
export type Papel = 'dono' | 'profissional' | 'cliente';
export type StatusAgendamento = 'reservado' | 'confirmado' | 'concluido' | 'cancelado' | 'falta';
export type FormaPagamento = 'local' | 'pix' | 'sinal' | 'pacote';

export interface Estabelecimento {
  id: string;
  slug: string;              // usado no link: /e/<slug>
  nome: string;
  tipo: TipoEstabelecimento;
  cor: string;               // cor principal da marca (hex)
  endereco?: string;
  telefone?: string;
  chavePix?: string;
  intervaloMin: number;      // passo da grade de horários
  sinalPercentual: number;   // % do sinal quando o serviço exige sinal
  assinaturaAtiva: boolean;
}

export interface Membro {
  id: string;
  estabelecimentoId: string;
  userId: string;
  nome: string;
  papel: 'dono' | 'profissional';
  comissaoPct: number;       // % do serviço que fica com o profissional
  atende: boolean;           // o dono também atende?
  servicoIds: string[];      // especialidades
  ativo: boolean;
}

export interface Servico {
  id: string;
  estabelecimentoId: string;
  nome: string;
  categoria: string;
  duracaoMin: number;
  preco: number;
  exigeSinal: boolean;
  ativo: boolean;
}

export interface HorarioFuncionamento {
  diaSemana: number;         // 0 = domingo
  abre: string;              // "09:00"
  fecha: string;             // "19:00"
  pausaInicio?: string;      // almoço
  pausaFim?: string;
}

export interface Bloqueio {
  id: string;
  estabelecimentoId: string;
  membroId: string;
  inicio: string;            // ISO
  fim: string;
  motivo: string;
}

export interface Cliente {
  id: string;                // user id
  nome: string;
  telefone?: string;
  email?: string;
}

export interface ClienteDoEstabelecimento extends Cliente {
  observacoes?: string;      // "gosta de máquina 2 nas laterais"
  atendimentos: number;
  ultimaVisita?: string;
  anamnese?: FichaPreenchida;
}

export interface Agendamento {
  id: string;
  estabelecimentoId: string;
  clienteId: string;
  clienteNome: string;
  profissionalId: string;
  profissionalNome: string;
  servicoId: string;
  servicoNome: string;
  inicio: string;            // ISO
  fim: string;
  status: StatusAgendamento;
  preco: number;
  pagamento: FormaPagamento;
  valorPago: number;
  pacoteClienteId?: string;
  criadoEm: string;
}

export interface Pacote {
  id: string;
  estabelecimentoId: string;
  nome: string;
  servicoId: string;
  sessoes: number;
  preco: number;
  validadeDias: number;
  ativo: boolean;
}

export interface PacoteDoCliente {
  id: string;
  pacoteId: string;
  nome: string;
  servicoId: string;
  clienteId: string;
  sessoesTotal: number;
  sessoesRestantes: number;
  validade: string;          // ISO
}

export interface PerguntaFicha {
  id: string;
  texto: string;
  tipo: 'sim_nao' | 'texto';
}

export interface FichaPreenchida {
  respostas: Record<string, string>;
  preenchidaEm: string;
}

export interface Promocao {
  id: string;
  estabelecimentoId: string;
  titulo: string;
  descricao: string;
  validaAte?: string;
}

export interface CobrancaPix {
  agendamentoId: string;
  valor: number;
  copiaECola: string;
  expiraEm: string;
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
}
