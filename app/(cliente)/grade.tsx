import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { profissionaisDoServico, vagasNoDia } from '@/src/dados/agenda';
import { api } from '@/src/dados/api';
import { DIAS_CURTOS, dinheiro, duracaoTexto, hhmm, inicioDoDia, somarDias } from '@/src/dados/datas';
import type { Vaga } from '@/src/dados/horarios';
import { agendarLembretes } from '@/src/lembretes';
import { useEstabelecimento } from '@/src/sessao';
import { FONTES, useTema } from '@/src/tema';
import type { FormaPagamento, HorarioFuncionamento, Membro, PacoteDoCliente, Servico } from '@/src/tipos';
import { Aviso, Botao, BotaoIcone, Carregando, Chip, Numero, Rotulo, Tela, Texto, Titulo } from '@/src/ui';

// Agendar escolhendo tudo de uma vez (para quem prefere ver a grade inteira).
export default function Grade() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const params = useLocalSearchParams<{ servico?: string }>();
  const [base, setBase] = useState<{ servicos: Servico[]; profs: Membro[]; expediente: HorarioFuncionamento[]; pacotes: PacoteDoCliente[] } | null>(null);
  const [servico, setServico] = useState<Servico | null>(null);
  const [profId, setProfId] = useState<string | null>(null);
  const [dia, setDia] = useState(inicioDoDia(new Date()));
  const [vagas, setVagas] = useState<Vaga[] | null>(null);
  const [vaga, setVaga] = useState<Vaga | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      const [servicos, profs, expediente, pacotes] = await Promise.all([api.servicos(est.id), api.profissionais(est.id), api.expediente(est.id), api.pacotesDoCliente(est.id)]);
      const ativos = servicos.filter(s => s.ativo);
      setBase({ servicos: ativos, profs, expediente, pacotes });
      setServico(ativos.find(s => s.id === params.servico) ?? ativos[0] ?? null);
    })();
  }, [est.id, params.servico]);

  useEffect(() => {
    if (!servico) return;
    setVagas(null); setVaga(null);
    vagasNoDia(est, servico, profId, dia).then(v => setVagas([...new Map(v.map(x => [x.inicio.getTime(), x])).values()]));
  }, [est, servico, profId, dia]);

  if (!base) return <Carregando />;
  const quem = servico ? profissionaisDoServico(base.profs, servico.id) : [];
  const abertos = new Set(base.expediente.map(e => e.diaSemana));
  const hoje = inicioDoDia(new Date());
  const dias = Array.from({ length: 14 }, (_, i) => somarDias(hoje, i));
  const pc = servico && base.pacotes.find(p => p.servicoId === servico.id && p.sessoesRestantes > 0);

  const confirmar = async (pagamento: FormaPagamento) => {
    if (!vaga || !servico) return;
    setErro(''); setOcupado(true);
    try {
      const ag = await api.agendar({ estabelecimentoId: est.id, servicoId: servico.id, profissionalId: vaga.profissionalId, inicio: vaga.inicio, pagamento, pacoteClienteId: pagamento === 'pacote' ? pc?.id : undefined });
      await agendarLembretes(ag, est.nome).catch(() => {});
      if (pagamento === 'pix' || pagamento === 'sinal') router.replace({ pathname: '/(cliente)/pagamento', params: { id: ag.id } });
      else router.replace('/(cliente)/horarios');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível marcar.');
      setVagas(null); vagasNoDia(est, servico, profId, dia).then(v => setVagas([...new Map(v.map(x => [x.inicio.getTime(), x])).values()]));
    } finally { setOcupado(false); }
  };

  return (
    <Tela rodape={vaga && servico ? (
      <View style={{ gap: 10 }}>
        <Texto forte>{servico.nome} · {dinheiro(servico.preco)} · {hhmm(vaga.inicio)} com {base.profs.find(p => p.id === vaga.profissionalId)?.nome}</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {pc ? <Botao pequeno titulo={`Usar pacote (${pc.sessoesRestantes})`} onPress={() => confirmar('pacote')} carregando={ocupado} /> : null}
          {servico.exigeSinal
            ? <Botao pequeno titulo={`Sinal ${dinheiro(Math.round(servico.preco * est.sinalPercentual) / 100)} no Pix`} onPress={() => confirmar('sinal')} carregando={ocupado} />
            : <Botao pequeno titulo="Pix agora" onPress={() => confirmar('pix')} carregando={ocupado} />}
          <Botao pequeno variante="secundaria" titulo={servico.exigeSinal ? 'Tudo no Pix' : 'Pagar no local'} onPress={() => confirmar(servico.exigeSinal ? 'pix' : 'local')} desativado={ocupado} />
        </View>
      </View>
    ) : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => router.back()} />
        <Titulo>Todos os horários</Titulo>
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      <View style={{ gap: 10 }}>
        <Rotulo>1 · {vocab.servico}</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {base.servicos.map(s => <Chip key={s.id} texto={`${s.nome} · ${duracaoTexto(s.duracaoMin)}`} ativo={servico?.id === s.id} onPress={() => { setServico(s); setProfId(null); }} />)}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Rotulo>2 · {vocab.profissional}</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip texto="Tanto faz" icone="shuffle" ativo={!profId} onPress={() => setProfId(null)} />
          {quem.map(p => <Chip key={p.id} texto={p.nome} ativo={profId === p.id} onPress={() => setProfId(p.id)} />)}
        </View>
      </View>

      <View style={{ gap: 10 }}>
        <Rotulo>3 · Dia</Rotulo>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {dias.map(d => {
            const fechado = !abertos.has(d.getDay()), ativo = d.getTime() === dia.getTime();
            return (
              <Pressable key={d.getTime()} accessibilityRole="button" accessibilityState={{ selected: ativo, disabled: fechado }} disabled={fechado} onPress={() => setDia(d)}
                style={{ width: 58, height: 68, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: fechado ? 'dashed' : 'solid',
                  backgroundColor: ativo ? cores.primaria : fechado ? 'transparent' : cores.superficie, borderColor: ativo ? cores.primaria : cores.borda }}>
                <Text style={{ fontFamily: FONTES.textoForte, fontSize: 11, color: ativo ? cores.sobrePrimaria : fechado ? cores.textoFraco : cores.textoSuave }}>{DIAS_CURTOS[d.getDay()].toUpperCase()}</Text>
                <Numero tamanho={22} cor={ativo ? cores.sobrePrimaria : fechado ? cores.textoFraco : cores.texto}>{d.getDate()}</Numero>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ gap: 10 }}>
        <Rotulo>4 · Horário</Rotulo>
        {vagas === null ? <Texto suave>Procurando…</Texto> : !vagas.length ? <Texto suave>Nenhum horário livre neste dia. Tente outro.</Texto> : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {vagas.map(v => <Chip key={v.inicio.getTime()} texto={hhmm(v.inicio)} ativo={vaga?.inicio.getTime() === v.inicio.getTime()} onPress={() => setVaga(v)} />)}
          </View>
        )}
      </View>
    </Tela>
  );
}
