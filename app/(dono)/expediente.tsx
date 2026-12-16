import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { DIAS_LONGOS } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import type { HorarioFuncionamento } from '@/src/tipos';
import { Aviso, Botao, Cabecalho, Campo, Card, Carregando, SimNao, Tela, Texto } from '@/src/ui';

type Dia = { aberto: boolean; abre: string; fecha: string; pausaInicio: string; pausaFim: string };
const hora = /^([01]?\d|2[0-3]):[0-5]\d$/;

export default function Expediente() {
  const { est } = useEstabelecimento();
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);

  useEffect(() => {
    api.expediente(est.id).then(h => setDias(Array.from({ length: 7 }, (_, i) => {
      const x = h.find(e => e.diaSemana === i);
      return { aberto: !!x, abre: x?.abre ?? '09:00', fecha: x?.fecha ?? '18:00', pausaInicio: x?.pausaInicio ?? '', pausaFim: x?.pausaFim ?? '' };
    })));
  }, [est.id]);
  if (!dias) return <Carregando />;

  const mudar = (i: number, d: Partial<Dia>) => setDias(dias.map((x, k) => (k === i ? { ...x, ...d } : x)));
  const salvar = async () => {
    setMsg(null);
    for (const [i, d] of dias.entries()) {
      if (!d.aberto) continue;
      if (!hora.test(d.abre) || !hora.test(d.fecha)) return setMsg({ t: `${DIAS_LONGOS[i]}: use o formato 09:00.`, ok: false });
      if ((d.pausaInicio || d.pausaFim) && (!hora.test(d.pausaInicio) || !hora.test(d.pausaFim))) return setMsg({ t: `${DIAS_LONGOS[i]}: preencha início e fim da pausa, ou deixe as duas vazias.`, ok: false });
    }
    const h: HorarioFuncionamento[] = dias.map((d, i) => ({ d, i })).filter(x => x.d.aberto).map(({ d, i }) => ({
      diaSemana: i, abre: d.abre.padStart(5, '0'), fecha: d.fecha.padStart(5, '0'), pausaInicio: d.pausaInicio || undefined, pausaFim: d.pausaFim || undefined,
    }));
    try { await api.salvarExpediente(est.id, h); setMsg({ t: 'Horário salvo. A agenda dos clientes já usa os novos horários.', ok: true }); }
    catch (e) { setMsg({ t: e instanceof Error ? e.message : 'Não foi possível salvar.', ok: false }); }
  };

  return (
    <Tela>
      <Cabecalho titulo="Horário de funcionamento" />
      {[1, 2, 3, 4, 5, 6, 0].map(i => {
        const d = dias[i];
        return (
          <Card key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <Texto forte style={{ textTransform: 'capitalize' }}>{DIAS_LONGOS[i]}</Texto>
              <SimNao valor={d.aberto} aoMudar={v => mudar(i, { aberto: v })} sim="Aberto" nao="Fechado" />
            </View>
            {d.aberto ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <View style={{ flexBasis: '45%', flexGrow: 1 }}><Campo rotulo="Abre" value={d.abre} onChangeText={t => mudar(i, { abre: t })} placeholder="09:00" /></View>
                <View style={{ flexBasis: '45%', flexGrow: 1 }}><Campo rotulo="Fecha" value={d.fecha} onChangeText={t => mudar(i, { fecha: t })} placeholder="18:00" /></View>
                <View style={{ flexBasis: '45%', flexGrow: 1 }}><Campo rotulo="Pausa de" value={d.pausaInicio} onChangeText={t => mudar(i, { pausaInicio: t })} placeholder="12:00" /></View>
                <View style={{ flexBasis: '45%', flexGrow: 1 }}><Campo rotulo="até" value={d.pausaFim} onChangeText={t => mudar(i, { pausaFim: t })} placeholder="13:00" /></View>
              </View>
            ) : null}
          </Card>
        );
      })}
      {msg ? <Aviso texto={msg.t} tom={msg.ok ? 'sucesso' : 'perigo'} /> : null}
      <Botao titulo="Salvar horários" onPress={salvar} />
    </Tela>
  );
}
