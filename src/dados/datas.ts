// Datas no fuso do aparelho, formatadas em português.

export const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const somarDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const somarMin = (d: Date, n: number) => new Date(d.getTime() + n * 60000);
export const mesmoDia = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "2026-12-16" no fuso local (sem virar UTC)
export const chaveDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const deChaveDia = (s: string) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };

export const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
export const minutosDe = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const ddmm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

export function nomeDoDia(d: Date, hoje = new Date()) {
  if (mesmoDia(d, hoje)) return 'Hoje';
  if (mesmoDia(d, somarDias(hoje, 1))) return 'Amanhã';
  const n = DIAS_LONGOS[d.getDay()];
  return n.charAt(0).toUpperCase() + n.slice(1);
}

// "Qua, 16/12 às 15:00"
export function dataHoraCurta(iso: string) {
  const d = new Date(iso);
  const dia = DIAS_CURTOS[d.getDay()];
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${ddmm(d)} às ${hhmm(d)}`;
}

export const dinheiro = (v: number) => {
  const [inteiro, centavos] = Math.abs(v).toFixed(2).split('.');
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${v < 0 ? '-' : ''}R$ ${milhar}${centavos === '00' ? '' : ',' + centavos}`;
};

export const duracaoTexto = (min: number) => {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};
