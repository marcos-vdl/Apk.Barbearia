import type { Membro, Servico } from '../tipos';
import { DIAS_LONGOS, inicioDoDia, somarDias } from './datas';
import type { FiltroHorario } from './agenda';

// =============================================================
//  CONVERSA GUIADA: entende frases simples, sem IA e sem custo.
//  "corte amanhã depois das 18h", "barba com o Diego sábado de manhã",
//  "drenagem dia 20 às 10". O que não entender, pergunta com botões.
// =============================================================

const tirarAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export interface Entendido {
  servico?: Servico;
  profissional?: Membro | 'tanto_faz';
  filtro: FiltroHorario;
  entendeuAlgo: boolean;
}

export function interpretar(texto: string, servicos: Servico[], profissionais: Membro[], hoje = new Date()): Entendido {
  const t = ' ' + tirarAcento(texto) + ' ';
  const r: Entendido = { filtro: {}, entendeuAlgo: false };

  // Serviço: pontua cada um pelas palavras do nome que aparecem no texto
  // ("cortar" casa com "Corte" pelo radical). Ganha quem tem todas as palavras;
  // empate → mais palavras ("corte e barba" vai para o combo, "barba" fica com Barba).
  const palavrasTexto = t.split(/[^a-z0-9]+/).filter(Boolean);
  const casa = (p: string) => {
    const raiz = p.length > 5 ? p.slice(0, -2) : p.length > 3 ? p.slice(0, -1) : p;
    return palavrasTexto.some(w => w === p || (raiz.length >= 3 && w.startsWith(raiz)));
  };
  let melhor: { s: Servico; nota: number } | undefined;
  for (const s of servicos) {
    const ps = tirarAcento(s.nome).split(/[^a-z0-9]+/).filter(p => p.length >= 3 && !['com', 'para', 'sem'].includes(p));
    if (!ps.length) continue;
    const achou = ps.filter(casa).length;
    if (!achou) continue;
    const nota = (achou === ps.length ? 100 : 0) + achou * 10 - ps.length;
    if (!melhor || nota > melhor.nota) melhor = { s, nota };
  }
  r.servico = melhor?.s;

  // Profissional pelo nome
  const prof = profissionais.find(p => t.includes(' ' + tirarAcento(p.nome.split(' ')[0]) + ' ') || t.includes(' ' + tirarAcento(p.nome.split(' ')[0]) + ','));
  if (prof) r.profissional = prof;
  else if (/tanto faz|qualquer|quem estiver/.test(t)) r.profissional = 'tanto_faz';

  // Dia
  const base = inicioDoDia(hoje);
  if (/ hoje /.test(t)) r.filtro.dia = base;
  else if (/depois de amanha/.test(t)) r.filtro.dia = somarDias(base, 2);
  else if (/ amanha /.test(t)) r.filtro.dia = somarDias(base, 1);
  else {
    const semana = DIAS_LONGOS.map(tirarAcento);
    const palavras = t.split(/[^a-z0-9]+/).filter(p => p.length >= 3);
    // "sab", "sabado", "sexta-feira", "seg"... (a palavra é o começo do nome do dia)
    const i = semana.findIndex(d => palavras.some(p => d.startsWith(p)));
    if (i >= 0) {
      let d = base;
      for (let k = 1; k <= 7; k++) { d = somarDias(base, k); if (d.getDay() === i) break; }
      r.filtro.dia = d;
    }
    const data = t.match(/ dia (\d{1,2})(?:\/(\d{1,2}))? /) ?? t.match(/ (\d{1,2})\/(\d{1,2}) /);
    if (data) {
      const dia = Number(data[1]), mes = data[2] ? Number(data[2]) - 1 : base.getMonth();
      let d = new Date(base.getFullYear(), mes, dia);
      if (d < base) d = data[2] ? new Date(base.getFullYear() + 1, mes, dia) : new Date(base.getFullYear(), mes + 1, dia);
      r.filtro.dia = d;
    }
  }

  // Hora e período
  const hora = (h: string, m?: string) => Number(h) * 60 + (m ? Number(m) : 0);
  const depois = t.match(/(?:depois|a partir) d[ao]s? (\d{1,2})(?:[:h](\d{2}))?/);
  const antes = t.match(/antes d[ao]s? (\d{1,2})(?:[:h](\d{2}))?/);
  const as = t.match(/ as (\d{1,2})(?:[:h](\d{2}))?/) ?? t.match(/ (\d{1,2})(?:h(\d{2})?| ?horas?)/);
  if (depois) r.filtro.depoisDe = hora(depois[1], depois[2]);
  if (antes) r.filtro.antesDe = hora(antes[1], antes[2]);
  if (as && !depois && !antes) { const m = hora(as[1], as[2]); r.filtro.depoisDe = m - 60; r.filtro.antesDe = m + 61; }
  if (/(^|[^a])manha/.test(t)) { r.filtro.depoisDe ??= 6 * 60; r.filtro.antesDe ??= 12 * 60; }
  if (/ tarde/.test(t)) { r.filtro.depoisDe ??= 12 * 60; r.filtro.antesDe ??= 18 * 60; }
  if (/ noite/.test(t)) { r.filtro.depoisDe ??= 18 * 60; }

  r.entendeuAlgo = !!(r.servico || r.profissional || r.filtro.dia || r.filtro.depoisDe !== undefined || r.filtro.antesDe !== undefined);
  return r;
}

export function descreverFiltro(f: FiltroHorario) {
  const partes: string[] = [];
  const h = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
  if (f.dia) partes.push(`no dia ${String(f.dia.getDate()).padStart(2, '0')}/${String(f.dia.getMonth() + 1).padStart(2, '0')}`);
  const periodo = f.depoisDe === 360 && f.antesDe === 720 ? 'de manhã' : f.depoisDe === 720 && f.antesDe === 1080 ? 'à tarde' : f.depoisDe === 1080 && f.antesDe === undefined ? 'à noite' : '';
  if (periodo) partes.push(periodo);
  else if (f.depoisDe !== undefined && f.antesDe !== undefined && f.antesDe - f.depoisDe === 121) partes.push(`por volta das ${h(f.depoisDe + 60)}`);
  else if (f.depoisDe !== undefined && f.antesDe !== undefined) partes.push(`entre ${h(f.depoisDe)} e ${h(f.antesDe)}`);
  else if (f.depoisDe !== undefined) partes.push(`depois das ${h(f.depoisDe)}`);
  else if (f.antesDe !== undefined) partes.push(`antes das ${h(f.antesDe)}`);
  return partes.join(' ');
}
