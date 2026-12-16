import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { dataHoraCurta, hhmm } from './dados/datas';
import type { Agendamento } from './tipos';

// =============================================================
//  LEMBRETES: notificação no celular 1 dia antes e 1 hora antes.
//  Ficam agendadas no próprio aparelho (funciona sem internet).
//  No navegador (PWA) não há lembrete: o horário aparece na tela inicial.
// =============================================================

const CHAVE = (id: string) => `lembretes:${id}`;

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function permitirLembretes() {
  if (Platform.OS === 'web') return false;
  const atual = await Notifications.getPermissionsAsync();
  if (atual.granted) return true;
  const pedido = await Notifications.requestPermissionsAsync();
  return pedido.granted;
}

export async function agendarLembretes(a: Agendamento, nomeLocal: string) {
  if (Platform.OS === 'web') return;
  if (!(await permitirLembretes())) return;
  const inicio = new Date(a.inicio);
  const avisos = [
    { quando: new Date(inicio.getTime() - 24 * 3600000), titulo: `Amanhã: ${a.servicoNome}`, corpo: `${dataHoraCurta(a.inicio)} com ${a.profissionalNome} · ${nomeLocal}` },
    { quando: new Date(inicio.getTime() - 3600000), titulo: `Daqui a 1 hora: ${a.servicoNome}`, corpo: `Às ${hhmm(inicio)} com ${a.profissionalNome} · ${nomeLocal}` },
  ].filter(x => x.quando.getTime() > Date.now());
  const ids: string[] = [];
  for (const x of avisos) {
    ids.push(await Notifications.scheduleNotificationAsync({
      content: { title: x.titulo, body: x.corpo },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: x.quando },
    }));
  }
  await AsyncStorage.setItem(CHAVE(a.id), JSON.stringify(ids)).catch(() => {});
}

export async function cancelarLembretes(agendamentoId: string) {
  if (Platform.OS === 'web') return;
  const t = await AsyncStorage.getItem(CHAVE(agendamentoId)).catch(() => null);
  for (const id of t ? JSON.parse(t) as string[] : []) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  await AsyncStorage.removeItem(CHAVE(agendamentoId)).catch(() => {});
}
