import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

// Carrega dados quando a tela aparece (e de novo sempre que volta para ela).
export function useCarregar<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const vivo = useRef(true);

  const carregar = useCallback(async () => {
    setErro('');
    try {
      const r = await fn();
      if (vivo.current) setDados(r);
    } catch (e) {
      if (vivo.current) setErro(e instanceof Error ? e.message : 'Não foi possível carregar.');
    } finally {
      if (vivo.current) setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(useCallback(() => {
    vivo.current = true;
    carregar();
    return () => { vivo.current = false; };
  }, [carregar]));

  return { dados, erro, carregando, recarregar: carregar, setDados };
}
