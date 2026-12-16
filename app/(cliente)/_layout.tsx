import { Redirect } from 'expo-router';
import { Abas } from '@/src/abas';
import { useSessao } from '@/src/sessao';
import { Carregando } from '@/src/ui';

export default function LayoutCliente() {
  const { atual, usuario, carregando } = useSessao();
  if (carregando) return <Carregando />;
  if (!usuario || !atual) return <Redirect href="/" />;
  return (
    <Abas
      abas={[
        { nome: 'index', titulo: 'Início', icone: 'home' },
        { nome: 'agendar', titulo: 'Agendar', icone: 'message-circle' },
        { nome: 'horarios', titulo: 'Horários', icone: 'clock' },
        { nome: 'perfil', titulo: 'Perfil', icone: 'user' },
      ]}
      escondidas={['grade', 'pagamento', 'pacotes', 'ficha']}
    />
  );
}
