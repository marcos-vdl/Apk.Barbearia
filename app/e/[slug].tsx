import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { api } from '@/src/dados/api';
import { useSessao } from '@/src/sessao';
import { Botao, Carregando, Tela, Vazio } from '@/src/ui';

// Link do estabelecimento: .../e/studio-bella
// Sem conta: guarda o link e pede para entrar. Com conta: já entra como cliente.
export default function LinkEstabelecimento() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { usuario, carregando, recarregar, escolher, setLinkPendente } = useSessao();
  const [naoAchou, setNaoAchou] = useState(false);

  useEffect(() => {
    if (carregando || !slug) return;
    if (!usuario) { setLinkPendente(slug); router.replace('/entrar'); return; }
    (async () => {
      const est = await api.buscarEstabelecimento(slug);
      setLinkPendente(null);
      if (!est) { setNaoAchou(true); return; }
      await api.entrarComoCliente(est.id);
      const v = await recarregar();
      await escolher(v.find(x => x.estabelecimento.id === est.id) ?? { estabelecimento: est, papel: 'cliente' });
      router.replace('/');
    })().catch(() => setNaoAchou(true));
  }, [slug, usuario, carregando, recarregar, escolher, setLinkPendente]);

  if (!naoAchou) return <Carregando />;
  return (
    <Tela>
      <Vazio icone="map-pin" titulo="Link não encontrado" texto="Confira com o estabelecimento se o link está certo."
        acao={<Botao titulo="Ver meus lugares" variante="secundaria" onPress={() => router.replace('/escolher')} />} />
    </Tela>
  );
}
