import type { Estabelecimento, Membro, Servico } from '../tipos';
import { api } from './api';
import { minutosDe, somarDias, inicioDoDia } from './datas';
import { vagasDoDia, type Vaga } from './horarios';

// Busca as vagas de um dia (ou dos próximos dias) para um serviço.

export interface FiltroHorario {
  dia?: Date;          // um dia específico
  depoisDe?: number;   // minutos do dia (ex: 18h = 1080)
  antesDe?: number;
}

export async function vagasNoDia(est: Estabelecimento, servico: Servico, profissionalId: string | null, dia: Date): Promise<Vaga[]> {
  const ini = inicioDoDia(dia), fim = somarDias(ini, 1);
  const [profs, expediente, ags, bloqueios] = await Promise.all([
    api.profissionais(est.id), api.expediente(est.id), api.agendamentosPeriodo(est.id, ini, fim), api.bloqueios(est.id, ini, fim),
  ]);
  const quem = profissionaisDoServico(profs, servico.id).filter(p => !profissionalId || p.id === profissionalId);
  return vagasDoDia({ dia: ini, servico, profissionais: quem, expediente, agendamentos: ags, bloqueios, intervaloMin: est.intervaloMin });
}

export function profissionaisDoServico(profs: Membro[], servicoId: string) {
  return profs.filter(p => p.ativo && p.atende && p.servicoIds.includes(servicoId));
}

// Próximas vagas a partir de hoje (até 3 semanas), respeitando o filtro.
export async function proximasVagas(est: Estabelecimento, servico: Servico, profissionalId: string | null, filtro: FiltroHorario = {}, limite = 4) {
  const hoje = inicioDoDia(new Date());
  const dias = filtro.dia ? [inicioDoDia(filtro.dia)] : Array.from({ length: 21 }, (_, i) => somarDias(hoje, i));
  const achadas: Vaga[] = [];
  const porDia = new Map<string, number>();
  for (const dia of dias) {
    const vagas = (await vagasNoDia(est, servico, profissionalId, dia)).filter(v => {
      const m = v.inicio.getHours() * 60 + v.inicio.getMinutes();
      return (filtro.depoisDe === undefined || m >= filtro.depoisDe) && (filtro.antesDe === undefined || m < filtro.antesDe);
    });
    // um horário por início (quando "tanto faz", fica o primeiro profissional livre)
    const unicos = [...new Map(vagas.map(v => [v.inicio.getTime(), v])).values()];
    for (const v of unicos) {
      const k = dia.toDateString();
      if ((porDia.get(k) ?? 0) >= 2 && !filtro.dia) continue;   // no máximo 2 por dia, para mostrar mais de um dia
      porDia.set(k, (porDia.get(k) ?? 0) + 1);
      achadas.push(v);
      if (achadas.length >= limite) return achadas;
    }
  }
  return achadas;
}

export const horaParaMin = minutosDe;
