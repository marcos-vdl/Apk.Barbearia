import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

// =============================================================
//  TEMA: claro e escuro, com a cor da marca de cada estabelecimento
// =============================================================

export type PreferenciaTema = 'sistema' | 'claro' | 'escuro';

export interface Cores {
  fundo: string;
  superficie: string;
  superficie2: string;
  borda: string;
  texto: string;
  textoSuave: string;
  textoFraco: string;
  primaria: string;        // cor da marca (fundo de botões, destaques)
  sobrePrimaria: string;   // texto em cima da cor da marca
  primariaTexto: string;   // cor da marca legível como texto sobre o fundo
  primariaSuave: string;   // fundo de chips e seleção
  sucesso: string;
  sucessoSuave: string;
  perigo: string;
  perigoSuave: string;
  info: string;
  infoSuave: string;
  barra: string;           // barra de navegação
}

export const FONTES = {
  titulo: 'Oswald_600SemiBold',
  tituloForte: 'Oswald_700Bold',
  texto: 'Inter_400Regular',
  textoMedio: 'Inter_500Medium',
  textoSemi: 'Inter_600SemiBold',
  textoForte: 'Inter_700Bold',
};

// ---- utilitários de cor ----
const hexParaRgb = (hex: string) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbParaHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const misturar = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = hexParaRgb(a);
  const [r2, g2, b2] = hexParaRgb(b);
  return rgbParaHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
};
const luminancia = (hex: string) => {
  const [r, g, b] = hexParaRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a: string, b: string) => {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};
// Escurece (ou clareia) a cor até ter contraste de leitura com o fundo.
const legivel = (cor: string, fundo: string) => {
  const alvo = luminancia(fundo) > 0.5 ? '#000000' : '#FFFFFF';
  let c = cor;
  for (let i = 0; i < 20 && contraste(c, fundo) < 4.5; i++) c = misturar(c, alvo, 0.1);
  return c;
};

export function montarCores(escuro: boolean, marca: string): Cores {
  const base = escuro
    ? { fundo: '#0B0B0C', superficie: '#17171A', superficie2: '#1F1F23', borda: '#2B2B30', texto: '#F2EFE8', textoSuave: '#B9B6BE', textoFraco: '#8E8C93', barra: '#111113' }
    : { fundo: '#F6F4EF', superficie: '#FFFFFF', superficie2: '#EFECE5', borda: '#E2DED5', texto: '#141416', textoSuave: '#55535B', textoFraco: '#6F6D75', barra: '#FFFFFF' };
  const sobrePrimaria = contraste(marca, '#0B0B0C') >= contraste(marca, '#FFFFFF') ? '#0B0B0C' : '#FFFFFF';
  return {
    ...base,
    primaria: marca,
    sobrePrimaria,
    primariaTexto: legivel(marca, base.fundo),
    primariaSuave: misturar(base.superficie, marca, escuro ? 0.16 : 0.18),
    sucesso: escuro ? '#6FD39A' : '#13723F',
    sucessoSuave: escuro ? '#12261B' : '#DDF3E6',
    perigo: escuro ? '#F08A8A' : '#B3261E',
    perigoSuave: escuro ? '#2A1616' : '#FBE3E1',
    info: escuro ? '#8FB3F7' : '#1F4FB5',
    infoSuave: escuro ? '#16203A' : '#E1EAFB',
  };
}

interface ContextoTema {
  cores: Cores;
  escuro: boolean;
  preferencia: PreferenciaTema;
  setPreferencia: (p: PreferenciaTema) => void;
  setMarca: (cor: string) => void;
}

const Ctx = createContext<ContextoTema | null>(null);
const CHAVE = 'tema:preferencia';
export const COR_PADRAO = '#E3B12F';
export const CORES_MARCA = ['#E3B12F', '#C2477A', '#4E9A86', '#3B6FD8', '#D9622B', '#7A55C7', '#1F1F23', '#B88A5A'];

export function ProvedorTema({ children }: { children: ReactNode }) {
  const sistema = useColorScheme();
  const [preferencia, setPref] = useState<PreferenciaTema>('sistema');
  const [marca, setMarca] = useState(COR_PADRAO);

  useEffect(() => {
    AsyncStorage.getItem(CHAVE).then(v => { if (v === 'claro' || v === 'escuro' || v === 'sistema') setPref(v); }).catch(() => {});
  }, []);

  const escuro = preferencia === 'sistema' ? sistema !== 'light' : preferencia === 'escuro';
  const valor = useMemo<ContextoTema>(() => ({
    cores: montarCores(escuro, marca),
    escuro,
    preferencia,
    setPreferencia: (p) => { setPref(p); AsyncStorage.setItem(CHAVE, p).catch(() => {}); },
    setMarca,
  }), [escuro, marca, preferencia]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useTema() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useTema fora do ProvedorTema');
  return c;
}
