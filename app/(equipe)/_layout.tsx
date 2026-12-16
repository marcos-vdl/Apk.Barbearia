import { Redirect } from 'expo-router';
import { Abas } from '@/src/abas';
import { useSessao } from '@/src/sessao';
import { Carregando } from '@/src/ui';

export default function LayoutEquipe() {
  const { atual, usuario, carregando } = useSessao();
  if (carregando) return <Carregando />;
  if (!usuario || !atual || atual.papel !== 'profissional') return <Redirect href="/" />;
  return (
    <Abas abas={[
      { nome: 'index', titulo: 'Minha agenda', icone: 'calendar' },
      { nome: 'ganhos', titulo: 'Meus ganhos', icone: 'trending-up' },
      { nome: 'perfil', titulo: 'Perfil', icone: 'user' },
    ]} />
  );
}
