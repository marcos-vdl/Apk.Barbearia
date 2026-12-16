// Configuração geral da plataforma.
// As chaves do Supabase vêm do arquivo .env (veja .env.exemplo).
// Sem elas, o app roda em MODO DEMONSTRAÇÃO, com dados de exemplo salvos no aparelho.

export const APP_NOME = 'Agenda 2.0';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const MODO_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

// Tempo que um horário fica reservado esperando o Pix (minutos).
export const RESERVA_PIX_MIN = 15;

// Cancelamento grátis até esta antecedência (horas).
export const CANCELAMENTO_HORAS = 2;
