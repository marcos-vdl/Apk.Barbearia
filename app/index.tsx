import { Redirect } from 'expo-router';
import { useSessao } from '@/src/sessao';
import { Carregando } from '@/src/ui';

// Decide a primeira tela: entrar, escolher o estabelecimento ou o painel do papel.
export default function Inicio() {
  const { carregando, usuario, atual, linkPendente } = useSessao();
  if (carregando) return <Carregando />;
  if (!usuario) return <Redirect href="/entrar" />;
  if (linkPendente) return <Redirect href={{ pathname: '/e/[slug]', params: { slug: linkPendente } }} />;
  if (!atual) return <Redirect href="/escolher" />;
  if (!atual.estabelecimento.assinaturaAtiva && atual.papel !== 'cliente') return <Redirect href="/assinatura" />;
  if (atual.papel === 'dono') return <Redirect href="/(dono)" />;
  if (atual.papel === 'profissional') return <Redirect href="/(equipe)" />;
  return <Redirect href="/(cliente)" />;
}
