import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { api } from '@/src/dados/api';
import { MESES_LONGOS, dinheiro } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import { BarraProgresso, BarrasPorDia } from '@/src/telas/Barras';
import { fimDoMes, inicioDoMes, resumir, variacao } from '@/src/telas/relatorio';
import { useTema } from '@/src/tema';
import { useCarregar } from '@/src/usarDados';
import { BotaoIcone, Card, Carregando, Kpi, Rotulo, Subtitulo, Tela, Texto, Titulo } from '@/src/ui';

// Resumo do mês para o dono: o título já diz o resultado.
export default function Resumo() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const { width } = useWindowDimensions();
  const [mes, setMes] = useState(inicioDoMes(new Date()));
  const { dados, carregando } = useCarregar(async () => {
    // Mês em andamento: compara com o mesmo pedaço do mês anterior (dia 1 até o mesmo dia),
    // senão o mês atual sempre pareceria pior.
    const anterior = new Date(mes.getFullYear(), mes.getMonth() - 1, 1);
    const hoje = new Date();
    const emAndamento = hoje >= mes && hoje < fimDoMes(mes);
    const ateAnt = emAndamento ? new Date(anterior.getFullYear(), anterior.getMonth(), Math.min(hoje.getDate(), new Date(mes.getFullYear(), mes.getMonth(), 0).getDate()) + 1) : mes;
    const [ags, agsAnt, profs, expediente] = await Promise.all([
      api.agendamentosPeriodo(est.id, mes, fimDoMes(mes)), api.agendamentosPeriodo(est.id, anterior, ateAnt), api.profissionais(est.id), api.expediente(est.id),
    ]);
    return { atual: resumir(ags, profs, expediente, mes, fimDoMes(mes)), antes: resumir(agsAnt, profs, expediente, anterior, ateAnt), emAndamento, dia: hoje.getDate() };
  }, [est.id, mes.getTime()]);
  if (carregando && !dados) return <Carregando />;
  const r = dados!.atual, a = dados!.antes;
  const v = variacao(r.faturamento, a.faturamento);
  const largo = width > 900;
  const nomeMes = MESES_LONGOS[mes.getMonth()];

  return (
    <Tela largura={1180}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Rotulo cor={cores.primariaTexto}>Resumo do mês</Rotulo>
          <Titulo grande={largo}>
            {nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)} rendeu {dinheiro(r.faturamento)}
            {v !== null ? `, ${Math.abs(v)}% ${v >= 0 ? 'acima' : 'abaixo'} de ${MESES_LONGOS[(mes.getMonth() + 11) % 12]}${dados!.emAndamento ? ` no mesmo período` : ''}` : ''}
          </Titulo>
        </View>
        <BotaoIcone icone="chevron-left" rotulo="Mês anterior" onPress={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} />
        <BotaoIcone icone="chevron-right" rotulo="Próximo mês" onPress={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Kpi valor={String(r.atendimentos)} rotulo={`atendimentos (${r.atendimentos - a.atendimentos >= 0 ? '+' : ''}${r.atendimentos - a.atendimentos})`} />
        <Kpi valor={dinheiro(r.ticket)} rotulo="ticket médio" />
        <Kpi valor={`${Math.round(r.ocupacao * 100)}%`} rotulo="agenda ocupada" cor={r.ocupacao >= 0.8 ? cores.sucesso : undefined} />
        <Kpi valor={String(r.faltas)} rotulo={`faltas (${a.faltas} no ${dados!.emAndamento ? 'mesmo período do mês' : 'mês'} anterior)`} cor={r.faltas > a.faltas ? cores.perigo : cores.sucesso} />
      </View>

      <View style={{ flexDirection: largo ? 'row' : 'column', gap: 14 }}>
        <Card style={largo ? { flex: 2 } : undefined}>
          <Subtitulo>Faturamento por dia</Subtitulo>
          <BarrasPorDia dias={r.dias} />
        </Card>
        <Card style={largo ? { flex: 1 } : undefined}>
          <Subtitulo>Mais vendidos</Subtitulo>
          {r.servicos.slice(0, 6).map(s => (
            <View key={s.nome} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Texto forte>{s.nome}</Texto><Texto suave>{s.qtd}</Texto>
              </View>
              <BarraProgresso valor={s.qtd / (r.servicos[0]?.qtd || 1)} />
            </View>
          ))}
          {!r.servicos.length ? <Texto suave>Nenhum atendimento concluído ainda.</Texto> : null}
        </Card>
      </View>

      <Card>
        <Subtitulo>{vocab.profissionais}</Subtitulo>
        {r.equipe.map(e => (
          <View key={e.membro.id} style={{ borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 10, gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Texto forte>{e.membro.nome}{e.membro.papel === 'dono' ? ' (dono)' : ''}</Texto>
              <Texto forte cor={cores.primariaTexto}>{dinheiro(e.faturou)}</Texto>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              <Texto pequeno suave>{e.atendimentos} atendimentos</Texto>
              <Texto pequeno suave>comissão {e.membro.papel === 'dono' ? '—' : `${dinheiro(e.comissao)} (${e.membro.comissaoPct}%)`}</Texto>
              <Texto pequeno suave>{e.faltas} faltas</Texto>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <BarraProgresso valor={e.ocupacao} cor={e.ocupacao >= 0.8 ? cores.sucesso : cores.primaria} />
              <Texto pequeno style={{ width: 70, textAlign: 'right' }}>{Math.round(e.ocupacao * 100)}% ocupada</Texto>
            </View>
          </View>
        ))}
      </Card>
    </Tela>
  );
}
