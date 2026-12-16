import { Redirect } from 'expo-router';
import { Abas } from '@/src/abas';
import { useSessao } from '@/src/sessao';
import { Carregando } from '@/src/ui';

export default function LayoutDono() {
  const { atual, usuario, carregando } = useSessao();
  if (carregando) return <Carregando />;
  if (!usuario || !atual || atual.papel !== 'dono') return <Redirect href="/" />;
  return (
    <Abas
      abas={[
        { nome: 'index', titulo: 'Agenda', icone: 'calendar' },
        { nome: 'clientes', titulo: 'Clientes', icone: 'users' },
        { nome: 'resumo', titulo: 'Resumo', icone: 'bar-chart-2' },
        { nome: 'ajustes', titulo: 'Ajustes', icone: 'settings' },
      ]}
      escondidas={['perfil', 'servicos', 'equipe', 'expediente', 'pacotes', 'ficha-modelo', 'promocoes', 'marca']}
    />
  );
}
