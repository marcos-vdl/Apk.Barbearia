import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { MODO_DEMO } from '@/src/config';
import { api } from '@/src/dados/api';
import { dataHoraCurta, dinheiro } from '@/src/dados/datas';
import { cancelarLembretes } from '@/src/lembretes';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import type { Agendamento, CobrancaPix } from '@/src/tipos';
import { Aviso, Botao, BotaoIcone, Card, Carregando, Icone, Linha, Numero, Tela, Texto, Titulo, Vazio } from '@/src/ui';

// Pix: QR code + copia e cola. O app confere sozinho quando o pagamento cai.
export default function Pagamento() {
  const { cores } = useTema();
  const { est } = useEstabelecimento();
  const p = useLocalSearchParams<{ id: string; copia?: string; valor?: string; expira?: string; nome?: string }>();
  const pacote = p.id?.startsWith('pacote-');
  const [ag, setAg] = useState<Agendamento | null>(null);
  const [pix, setPix] = useState<CobrancaPix | null>(p.copia ? { agendamentoId: p.id, copiaECola: p.copia, valor: Number(p.valor), expiraEm: p.expira ?? '' } : null);
  const [pago, setPago] = useState(false);
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    if (pacote || !p.id) return;
    (async () => {
      try {
        const meus = await api.meusAgendamentos(est.id);
        const a = meus.find(x => x.id === p.id) ?? null;
        setAg(a);
        if (!a) return;
        if (a.status === 'confirmado') { setPago(true); return; }
        const valor = a.pagamento === 'sinal' ? Math.round(a.preco * est.sinalPercentual) / 100 : a.preco;
        setPix(await api.gerarPix(a.id, valor));
      } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível gerar o Pix.'); }
    })();
  }, [p.id, pacote, est.id, est.sinalPercentual]);

  // Confere o pagamento a cada 4 segundos
  useEffect(() => {
    if (!pix || pago) return;
    const t = setInterval(async () => {
      setAgora(Date.now());
      if (await api.pagamentoConfirmado(pix.agendamentoId).catch(() => false)) setPago(true);
    }, 4000);
    return () => clearInterval(t);
  }, [pix, pago]);

  const restante = pix?.expiraEm ? Math.max(0, new Date(pix.expiraEm).getTime() - agora) : 0;
  const min = Math.floor(restante / 60000), seg = Math.floor((restante % 60000) / 1000);

  if (pago) {
    return (
      <Tela>
        <Vazio icone="check-circle" titulo="Pagamento confirmado!"
          texto={pacote ? 'Seu pacote já está ativo. É só agendar as sessões.' : ag ? `${ag.servicoNome} · ${dataHoraCurta(ag.inicio)} com ${ag.profissionalNome}. Te lembramos um dia antes e uma hora antes.` : 'Tudo certo.'}
          acao={<Botao titulo={pacote ? 'Agendar sessão' : 'Ver meus horários'} onPress={() => router.replace(pacote ? '/(cliente)/agendar' : '/(cliente)/horarios')} />} />
      </Tela>
    );
  }
  if (!pix && !erro) return <Carregando />;

  return (
    <Tela largura={520}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => router.back()} />
        <Titulo>Pagar com Pix</Titulo>
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      {ag ? (
        <Card>
          <Linha rotulo={pacote ? 'Pacote' : 'Serviço'} valor={ag.servicoNome} forte />
          <Linha rotulo="Quando" valor={dataHoraCurta(ag.inicio)} />
          <Linha rotulo="Com" valor={ag.profissionalNome} />
          {ag.pagamento === 'sinal' ? <Linha rotulo="Restante no dia" valor={dinheiro(ag.preco - (pix?.valor ?? 0))} /> : null}
        </Card>
      ) : p.nome ? <Card><Linha rotulo="Pacote" valor={p.nome} forte /></Card> : null}

      {pix ? (
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, alignItems: 'center', gap: 12 }}>
          <Texto forte cor="#141416">{ag?.pagamento === 'sinal' ? 'Sinal para garantir o horário' : 'Valor'}</Texto>
          <Numero tamanho={34} cor="#141416">{dinheiro(pix.valor)}</Numero>
          <QRCode value={pix.copiaECola} size={200} />
          <Texto pequeno cor="#55535B" style={{ textAlign: 'center' }}>Abra o app do seu banco, escolha Pix e leia o QR code, ou copie o código.</Texto>
          <Botao titulo={copiado ? 'Código copiado' : 'Copiar código Pix'} icone={copiado ? 'check' : 'copy'} style={{ alignSelf: 'stretch' }}
            onPress={async () => { await Clipboard.setStringAsync(pix.copiaECola); setCopiado(true); setTimeout(() => setCopiado(false), 2500); }} />
        </View>
      ) : null}

      {pix ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icone nome="clock" cor={cores.primariaTexto} />
            <Texto style={{ flex: 1 }}>
              {restante > 0 ? `Horário reservado por mais ${min}:${String(seg).padStart(2, '0')} min. A confirmação aparece aqui sozinha.` : 'O tempo da reserva acabou. Se já pagou, aguarde a confirmação.'}
            </Texto>
          </View>
          {MODO_DEMO ? <Texto pequeno suave>Demonstração: o pagamento é confirmado sozinho em alguns segundos.</Texto> : null}
        </Card>
      ) : null}

      {ag ? (
        <Botao titulo="Desistir deste horário" variante="perigo" onPress={async () => {
          await api.mudarStatus(ag.id, 'cancelado'); await cancelarLembretes(ag.id); router.replace('/(cliente)/horarios');
        }} />
      ) : null}
    </Tela>
  );
}
