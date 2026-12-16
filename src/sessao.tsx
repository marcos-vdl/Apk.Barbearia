import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Vinculo } from './dados/api';
import { COR_PADRAO, useTema } from './tema';
import type { Usuario } from './tipos';
import { vocabulario, type Vocabulario } from './vocabulario';

// =============================================================
//  SESSÃO: quem está usando e em qual estabelecimento.
//  A mesma pessoa pode ser dona de um lugar e cliente de outro.
// =============================================================

interface ContextoSessao {
  carregando: boolean;
  usuario: Usuario | null;
  vinculos: Vinculo[];
  atual: Vinculo | null;
  vocab: Vocabulario;
  escolher: (v: Vinculo | null) => Promise<void>;
  recarregar: () => Promise<Vinculo[]>;
  linkPendente: string | null;
  setLinkPendente: (slug: string | null) => void;
}

const Ctx = createContext<ContextoSessao | null>(null);
const CHAVE = 'sessao:atual';

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const { setMarca } = useTema();
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [vinculos, setVinculos] = useState<Vinculo[]>([]);
  const [atual, setAtual] = useState<Vinculo | null>(null);
  const [linkPendente, setLinkPendente] = useState<string | null>(null);

  const carregarVinculos = useCallback(async (u: Usuario | null) => {
    if (!u) { setVinculos([]); setAtual(null); return []; }
    const v = await api.vinculos(u.id);
    setVinculos(v);
    const salvo = await AsyncStorage.getItem(CHAVE).catch(() => null);
    const achado = v.find(x => `${x.estabelecimento.id}:${x.papel}` === salvo) ?? (v.length === 1 ? v[0] : null);
    setAtual(achado);
    return v;
  }, []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const u = await api.usuarioAtual().catch(() => null);
      if (!vivo) return;
      setUsuario(u);
      await carregarVinculos(u).catch(() => {});
      setCarregando(false);
    })();
    // Ao entrar/sair: mostra "carregando" até saber os vínculos, para não cair
    // na tela de escolha por um instante quando só existe um estabelecimento.
    const parar = api.aoMudarSessao(async (u) => {
      setCarregando(true);
      await carregarVinculos(u).catch(() => {});
      setUsuario(u);
      setCarregando(false);
    });
    return () => { vivo = false; parar(); };
  }, [carregarVinculos]);

  useEffect(() => { setMarca(atual?.estabelecimento.cor ?? COR_PADRAO); }, [atual, setMarca]);

  const valor = useMemo<ContextoSessao>(() => ({
    carregando, usuario, vinculos, atual, linkPendente, setLinkPendente,
    vocab: vocabulario(atual?.estabelecimento.tipo ?? 'salao'),
    escolher: async (v) => {
      setAtual(v);
      if (v) await AsyncStorage.setItem(CHAVE, `${v.estabelecimento.id}:${v.papel}`).catch(() => {});
      else await AsyncStorage.removeItem(CHAVE).catch(() => {});
    },
    recarregar: () => carregarVinculos(usuario),
  }), [carregando, usuario, vinculos, atual, linkPendente, carregarVinculos]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useSessao() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSessao fora do ProvedorSessao');
  return c;
}

// Estabelecimento atual (as telas internas só abrem com um escolhido)
// Ao sair ou trocar de estabelecimento, as telas abertas ainda renderizam uma vez
// antes do redirecionamento: usam o último escolhido em vez de quebrar.
let ultimo: Vinculo | null = null;
export function useEstabelecimento() {
  const { atual, vocab } = useSessao();
  if (atual) ultimo = atual;
  const v = atual ?? ultimo;
  if (!v) throw new Error('Nenhum estabelecimento escolhido');
  return { est: v.estabelecimento, papel: v.papel, membroId: v.membroId, vocab };
}
