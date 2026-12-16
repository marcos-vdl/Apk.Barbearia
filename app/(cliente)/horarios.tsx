import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CANCELAMENTO_HORAS } from '@/src/config';
import { api } from '@/src/dados/api';
import { DIAS_CURTOS, MESES_CURTOS, dinheiro, hhmm } from '@/src/dados/datas';
import { cancelarLembretes } from '@/src/lembretes';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import type { Agendamento } from '@/src/tipos';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, Card, Carregando, Chip, Numero, Selo, Tela, Texto, Titulo, Vazio } from '@/src/ui';

const STATUS: Record<string, [string, 'sucesso' | 'aviso' | 'perigo' | 'neutro' | 'info']> = {
  reservado: ['Aguardando Pix', 'aviso'], confirmado: ['Confirmado', 'sucesso'], concluido: ['Concluído', 'neutro'],
  cancelado: ['Cancelado', 'perigo'], falta: ['Não compareceu', 'perigo'],
};

export default function Horarios() {
  const { cores } = useTema();
  const { est } = useEstabelecimento();
  const [aba, setAba] = useState<'proximos' | 'historico'>('proximos');
  const [erro, setErro] = useState('');
  const { dados, carregando, recarregar } = useCarregar(() => api.meusAgendamentos(est.id), [est.id]);
  if (carregando && !dados) return <Carregando />;

  const agora = Date.now();
  const proximos = (dados ?? []).filter(a => new Date(a.fim).getTime() > agora && ['reservado', 'confirmado'].includes(a.status)).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const historico = (dados ?? []).filter(a => !proximos.includes(a));
  const lista = aba === 'proximos' ? proximos : historico;

  const cancelar = async (a: Agendamento) => {
    setErro('');
    try { await api.mudarStatus(a.id, 'cancelado'); await cancelarLembretes(a.id); recarregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível cancelar.'); }
  };

  return (
    <Tela>
      <Titulo>Meus horários</Titulo>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip texto={`Próximos · ${proximos.length}`} ativo={aba === 'proximos'} onPress={() => setAba('proximos')} />
        <Chip texto="Histórico" ativo={aba === 'historico'} onPress={() => setAba('historico')} />
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      {!lista.length ? (
        <Vazio titulo={aba === 'proximos' ? 'Nenhum horário marcado' : 'Nada por aqui ainda'} texto="Seus agendamentos aparecem aqui."
          acao={aba === 'proximos' ? <Botao titulo="Marcar agora" onPress={() => router.push('/(cliente)/agendar')} /> : undefined} />
      ) : lista.map(a => {
        const d = new Date(a.inicio);
        const [txt, tom] = STATUS[a.status];
        const podeCancelar = new Date(a.inicio).getTime() - agora > CANCELAMENTO_HORAS * 3600000;
        return (
          <Card key={a.id}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <View style={{ width: 64, borderRadius: 14, paddingVertical: 8, alignItems: 'center', backgroundColor: aba === 'proximos' ? cores.primaria : cores.superficie2 }}>
                <Texto pequeno forte cor={aba === 'proximos' ? cores.sobrePrimaria : cores.textoSuave}>{DIAS_CURTOS[d.getDay()].toUpperCase()}</Texto>
                <Numero tamanho={26} cor={aba === 'proximos' ? cores.sobrePrimaria : cores.texto}>{String(d.getDate()).padStart(2, '0')}</Numero>
                <Texto pequeno forte cor={aba === 'proximos' ? cores.sobrePrimaria : cores.textoSuave}>{MESES_CURTOS[d.getMonth()].toUpperCase()}</Texto>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Numero tamanho={22}>{hhmm(d)}</Numero>
                <Texto forte>{a.servicoNome} · {a.profissionalNome}</Texto>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  <Selo texto={txt} tom={tom} />
                  <Selo texto={a.pagamento === 'pacote' ? 'Pacote' : a.valorPago >= a.preco ? 'Pago' : a.valorPago > 0 ? `Sinal pago · falta ${dinheiro(a.preco - a.valorPago)}` : `Pagar ${dinheiro(a.preco)} no local`} />
                </View>
              </View>
            </View>
            {aba === 'proximos' ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {a.status === 'reservado'
                  ? <Botao pequeno titulo="Pagar Pix" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/(cliente)/pagamento', params: { id: a.id } })} />
                  : <Botao pequeno variante="secundaria" titulo="Remarcar" style={{ flex: 1 }} onPress={async () => { await cancelar(a); router.push({ pathname: '/(cliente)/agendar', params: { servico: a.servicoId } }); }} desativado={!podeCancelar} />}
                <Botao pequeno variante="perigo" titulo="Cancelar" style={{ flex: 1 }} onPress={() => cancelar(a)} desativado={!podeCancelar} />
              </View>
            ) : null}
          </Card>
        );
      })}
      {aba === 'proximos' && proximos.length ? (
        <Texto pequeno suave>Cancelamento e remarcação grátis até {CANCELAMENTO_HORAS} horas antes. Depois disso, fale com o estabelecimento.</Texto>
      ) : null}
    </Tela>
  );
}
