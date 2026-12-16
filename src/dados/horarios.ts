import type { Agendamento, Bloqueio, HorarioFuncionamento, Membro, Servico } from '../tipos';
import { inicioDoDia, minutosDe, somarMin } from './datas';

// =============================================================
//  HORÁRIOS LIVRES
//  A mesma conta roda no app (modo demo) e no banco (função
//  horarios_livres no Supabase). Um horário está livre quando:
//   - cabe dentro do expediente do dia (fora da pausa),
//   - não cruza outro agendamento ativo nem bloqueio do profissional,
//   - não está no passado.
// =============================================================

export interface Vaga {
  inicio: Date;
  profissionalId: string;
}

const ativos = new Set(['reservado', 'confirmado', 'concluido']);
const cruza = (a1: number, a2: number, b1: number, b2: number) => a1 < b2 && b1 < a2;

export function vagasDoDia(params: {
  dia: Date;
  servico: Servico;
  profissionais: Membro[];          // já filtrados pelos que fazem o serviço
  expediente: HorarioFuncionamento[];
  agendamentos: Agendamento[];
  bloqueios: Bloqueio[];
  intervaloMin: number;
  agora?: Date;
}): Vaga[] {
  const { dia, servico, profissionais, expediente, agendamentos, bloqueios, intervaloMin } = params;
  const agora = params.agora ?? new Date();
  const h = expediente.find(e => e.diaSemana === dia.getDay());
  if (!h) return [];
  const base = inicioDoDia(dia);
  const abre = minutosDe(h.abre), fecha = minutosDe(h.fecha);
  const p1 = h.pausaInicio ? minutosDe(h.pausaInicio) : -1, p2 = h.pausaFim ? minutosDe(h.pausaFim) : -1;
  const vagas: Vaga[] = [];

  for (const prof of profissionais) {
    const ocupado = [
      ...agendamentos.filter(a => a.profissionalId === prof.id && ativos.has(a.status)).map(a => [new Date(a.inicio).getTime(), new Date(a.fim).getTime()]),
      ...bloqueios.filter(b => b.membroId === prof.id).map(b => [new Date(b.inicio).getTime(), new Date(b.fim).getTime()]),
    ];
    for (let m = abre; m + servico.duracaoMin <= fecha; m += intervaloMin) {
      if (p1 >= 0 && cruza(m, m + servico.duracaoMin, p1, p2)) continue;
      const ini = somarMin(base, m), fim = somarMin(base, m + servico.duracaoMin);
      if (ini.getTime() < agora.getTime() + 15 * 60000) continue;
      if (ocupado.some(([o1, o2]) => cruza(ini.getTime(), fim.getTime(), o1, o2))) continue;
      vagas.push({ inicio: ini, profissionalId: prof.id });
    }
  }
  return vagas.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
}

// Junta vagas de vários profissionais no mesmo horário (para "tanto faz").
export function horariosUnicos(vagas: Vaga[]) {
  const mapa = new Map<number, Vaga>();
  for (const v of vagas) if (!mapa.has(v.inicio.getTime())) mapa.set(v.inicio.getTime(), v);
  return [...mapa.values()];
}
