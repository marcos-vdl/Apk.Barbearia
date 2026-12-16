import { View } from 'react-native';
import { ddmm, dinheiro } from '../dados/datas';
import { misturar, useTema } from '../tema';
import { Texto } from '../ui';

// Faturamento por dia em barras (sem biblioteca de gráfico).
export function BarrasPorDia({ dias }: { dias: { dia: Date; valor: number; aberto: boolean }[] }) {
  const { cores } = useTema();
  const max = Math.max(1, ...dias.map(d => d.valor));
  const melhor = dias.reduce((m, d) => (d.valor > m.valor ? d : m), dias[0] ?? { dia: new Date(), valor: 0, aberto: true });
  if (!dias.length) return null;
  return (
    <View style={{ gap: 6 }}>
      <View accessibilityLabel={`Melhor dia: ${ddmm(melhor.dia)} com ${dinheiro(melhor.valor)}`}
        style={{ height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 3, borderBottomWidth: 1, borderBottomColor: cores.borda }}>
        {dias.map(d => (
          <View key={d.dia.getTime()} style={{
            flex: 1, borderTopLeftRadius: 4, borderTopRightRadius: 4,
            height: d.valor ? `${Math.max(4, (d.valor / max) * 100)}%` : 3,
            backgroundColor: !d.aberto ? cores.superficie2 : d === melhor ? cores.primaria : misturar(cores.superficie, cores.primaria, 0.42),
          }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Texto pequeno suave>{ddmm(dias[0].dia)}</Texto>
        <Texto pequeno suave>melhor dia: {ddmm(melhor.dia)} · {dinheiro(melhor.valor)}</Texto>
        <Texto pequeno suave>{ddmm(dias[dias.length - 1].dia)}</Texto>
      </View>
    </View>
  );
}

export function BarraProgresso({ valor, cor }: { valor: number; cor?: string }) {
  const { cores } = useTema();
  return (
    <View style={{ height: 8, backgroundColor: cores.superficie2, borderRadius: 6, overflow: 'hidden', flex: 1 }}>
      <View style={{ height: '100%', width: `${Math.round(Math.min(1, valor) * 100)}%`, backgroundColor: cor ?? cores.primaria, borderRadius: 6 }} />
    </View>
  );
}
