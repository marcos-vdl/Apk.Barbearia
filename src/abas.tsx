import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { FONTES, useTema } from './tema';

// Barra de abas comum aos três painéis (cliente, equipe e dono).
type Aba = { nome: string; titulo: string; icone: ComponentProps<typeof Feather>['name'] };

export function Abas({ abas, escondidas = [] }: { abas: Aba[]; escondidas?: string[] }) {
  const { cores } = useTema();
  return (
    <Tabs backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: cores.fundo },
        tabBarActiveTintColor: cores.primariaTexto,
        tabBarInactiveTintColor: cores.textoFraco,
        tabBarStyle: { backgroundColor: cores.barra, borderTopColor: cores.borda, minHeight: 64 },
        tabBarLabelStyle: { fontFamily: FONTES.textoSemi, fontSize: 12 },
      }}
    >
      {abas.map(a => (
        <Tabs.Screen key={a.nome} name={a.nome} options={{ title: a.titulo, tabBarIcon: ({ color }) => <Feather name={a.icone} size={22} color={color} /> }} />
      ))}
      {escondidas.map(n => <Tabs.Screen key={n} name={n} options={{ href: null }} />)}
    </Tabs>
  );
}
