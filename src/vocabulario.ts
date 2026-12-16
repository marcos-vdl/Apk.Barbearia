import type { TipoEstabelecimento } from './tipos';

// Palavras que mudam conforme o tipo do estabelecimento.
// Barbearia fala "barbeiro" e "corte"; salão e estética falam "profissional" e "procedimento".
export interface Vocabulario {
  estabelecimento: string;
  profissional: string;
  profissionais: string;
  servico: string;
  servicos: string;
  saudacao: string;           // pergunta de abertura da conversa
  oDeSempre: string;
}

const VOCAB: Record<TipoEstabelecimento, Vocabulario> = {
  barbearia: {
    estabelecimento: 'Barbearia',
    profissional: 'Barbeiro',
    profissionais: 'Barbeiros',
    servico: 'Serviço',
    servicos: 'Serviços',
    saudacao: 'O que vai ser hoje?',
    oDeSempre: 'O de sempre',
  },
  salao: {
    estabelecimento: 'Salão',
    profissional: 'Profissional',
    profissionais: 'Profissionais',
    servico: 'Serviço',
    servicos: 'Serviços',
    saudacao: 'Qual serviço você quer fazer?',
    oDeSempre: 'Repetir o último',
  },
  estetica: {
    estabelecimento: 'Clínica',
    profissional: 'Profissional',
    profissionais: 'Profissionais',
    servico: 'Procedimento',
    servicos: 'Procedimentos',
    saudacao: 'Qual procedimento você quer agendar?',
    oDeSempre: 'Próxima sessão',
  },
};

export const vocabulario = (tipo: TipoEstabelecimento): Vocabulario => VOCAB[tipo] ?? VOCAB.salao;

export const NOMES_TIPO: Record<TipoEstabelecimento, string> = {
  barbearia: 'Barbearia',
  salao: 'Salão de beleza',
  estetica: 'Estética',
};
