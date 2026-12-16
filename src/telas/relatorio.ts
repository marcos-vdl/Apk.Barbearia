import type { Agendamento, HorarioFuncionamento, Membro } from '../tipos';
import { minutosDe, somarDias } from '../dados/datas';

// Contas do resumo do mês (dono) e dos ganhos (profissional).

export const inicioDoMes = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const fimDoMes = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 1);

export function resumir(ags: Agendamento[], profs: Membro[], expediente: HorarioFuncionamento[], de: Date, ate: Date) {
  const feitos = ags.filter(a => a.status === 'concluido');
  const faturamento = feitos.reduce((s, a) => s + a.preco, 0);
  const faltas = ags.filter(a => a.status === 'falta').length;
  const ticket = feitos.length ? faturamento / feitos.length : 0;

  // minutos de expediente no período (até hoje), por profissional que atende
  const hoje = new Date();
  let minutosAbertos = 0;
  for (let d = de; d < ate && d <= hoje; d = somarDias(d, 1)) {
    const h = expediente.find(e => e.diaSemana === d.getDay());
    if (!h) continue;
    let m = minutosDe(h.fecha) - minutosDe(h.abre);
    if (h.pausaInicio && h.pausaFim) m -= minutosDe(h.pausaFim) - minutosDe(h.pausaInicio);
    minutosAbertos += Math.max(0, m);
  }
  const minutos = (lista: Agendamento[]) => lista.reduce((s, a) => s + (new Date(a.fim).getTime() - new Date(a.inicio).getTime()) / 60000, 0);
  const atendem = profs.filter(p => p.atende);
  const ocupacao = minutosAbertos && atendem.length ? Math.min(1, minutos(feitos) / (minutosAbertos * atendem.length)) : 0;

  const dias: { dia: Date; valor: number; aberto: boolean }[] = [];
  for (let d = de; d < ate && d <= hoje; d = somarDias(d, 1)) {
    const dd = d;
    dias.push({ dia: dd, aberto: expediente.some(e => e.diaSemana === dd.getDay()), valor: feitos.filter(a => sameLocalDay(new Date(a.inicio), dd)).reduce((s, a) => s + a.preco, 0) });
  }

  const porServico = new Map<string, { nome: string; qtd: number; valor: number }>();
  for (const a of feitos) {
    const x = porServico.get(a.servicoId) ?? { nome: a.servicoNome, qtd: 0, valor: 0 };
    x.qtd++; x.valor += a.preco; porServico.set(a.servicoId, x);
  }

  const equipe = atendem.map(p => {
    const meus = feitos.filter(a => a.profissionalId === p.id);
    const fat = meus.reduce((s, a) => s + a.preco, 0);
    return {
      membro: p, atendimentos: meus.length, faturou: fat, comissao: p.papel === 'dono' ? 0 : fat * p.comissaoPct / 100,
      ocupacao: minutosAbertos ? Math.min(1, minutos(meus) / minutosAbertos) : 0,
      faltas: ags.filter(a => a.status === 'falta' && a.profissionalId === p.id).length,
    };
  }).sort((a, b) => b.faturou - a.faturou);

  return { faturamento, atendimentos: feitos.length, faltas, ticket, ocupacao, dias, servicos: [...porServico.values()].sort((a, b) => b.qtd - a.qtd), equipe };
}

const sameLocalDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const variacao = (agora: number, antes: number) => (antes ? Math.round((agora / antes - 1) * 100) : null);
