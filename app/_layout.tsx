import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { Oswald_600SemiBold, Oswald_700Bold } from '@expo-google-fonts/oswald';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProvedorSessao } from '@/src/sessao';
import { ProvedorTema, useTema } from '@/src/tema';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Raiz() {
  const { cores, escuro } = useTema();
  return (
    <>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cores.fundo }, animation: 'fade' }} />
    </>
  );
}

export default function Layout() {
  const [fontes] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Oswald_600SemiBold, Oswald_700Bold });
  useEffect(() => { if (fontes) SplashScreen.hideAsync().catch(() => {}); }, [fontes]);
  if (!fontes) return null;
  return (
    <SafeAreaProvider>
      <ProvedorTema>
        <ProvedorSessao>
          <Raiz />
        </ProvedorSessao>
      </ProvedorTema>
    </SafeAreaProvider>
  );
}
