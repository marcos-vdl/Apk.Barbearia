import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { MESES_LONGOS, dinheiro } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import { BarraProgresso, BarrasPorDia } from '@/src/telas/Barras';
import { fimDoMes, inicioDoMes, resumir } from '@/src/telas/relatorio';
import { useTema } from '@/src/tema';
import { useCarregar } from '@/src/usarDados';
import { BotaoIcone, Card, Carregando, Kpi, Rotulo, Subtitulo, Tela, Texto, Titulo } from '@/src/ui';

// Ganhos do profissional: só os dele (o banco não deixa ver os dos colegas).
export default function Ganhos() {
  const { cores } = useTema();
  const { est, membroId } = useEstabelecimento();
  const [mes, setMes] = useState(inicioDoMes(new Date()));
  const { dados, carregando } = useCarregar(async () => {
    const [ags, profs, expediente] = await Promise.all([api.agendamentosPeriodo(est.id, mes, fimDoMes(mes), membroId), api.profissionais(est.id), api.expediente(est.id)]);
    const eu = profs.filter(p => p.id === membroId);
    return { r: resumir(ags, eu, expediente, mes, fimDoMes(mes)), eu: eu[0] };
  }, [est.id, membroId, mes.getTime()]);
  if (carregando && !dados) return <Carregando />;
  const { r, eu } = dados!;
  const minha = r.faturamento * (eu?.comissaoPct ?? 0) / 100;

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Rotulo cor={cores.primariaTexto}>{MESES_LONGOS[mes.getMonth()]}</Rotulo>
          <Titulo>Você fez {dinheiro(minha)}</Titulo>
        </View>
        <BotaoIcone icone="chevron-left" rotulo="Mês anterior" onPress={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} />
        <BotaoIcone icone="chevron-right" rotulo="Próximo mês" onPress={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Kpi valor={String(r.atendimentos)} rotulo="atendimentos" />
        <Kpi valor={dinheiro(r.faturamento)} rotulo="atendeu no total" />
        <Kpi valor={`${eu?.comissaoPct ?? 0}%`} rotulo="sua comissão" />
      </View>
      <Card>
        <Subtitulo>Por dia</Subtitulo>
        <BarrasPorDia dias={r.dias} />
      </Card>
      <Card>
        <Subtitulo>O que você mais fez</Subtitulo>
        {r.servicos.map(s => (
          <View key={s.nome} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Texto forte>{s.nome}</Texto><Texto suave>{s.qtd} · {dinheiro(s.valor * (eu?.comissaoPct ?? 0) / 100)}</Texto></View>
            <BarraProgresso valor={s.qtd / (r.servicos[0]?.qtd || 1)} />
          </View>
        ))}
        {!r.servicos.length ? <Texto suave>Nenhum atendimento concluído neste mês.</Texto> : null}
      </Card>
    </Tela>
  );
}
