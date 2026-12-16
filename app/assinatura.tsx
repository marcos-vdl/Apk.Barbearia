import { router } from 'expo-router';
import { APP_NOME } from '@/src/config';
import { useSessao } from '@/src/sessao';
import { Botao, Tela, Vazio } from '@/src/ui';

// Mostrada à equipe quando a assinatura do estabelecimento está vencida.
export default function Assinatura() {
  const { atual, escolher } = useSessao();
  return (
    <Tela>
      <Vazio icone="lock" titulo="Assinatura pausada"
        texto={`O painel de ${atual?.estabelecimento.nome ?? 'seu estabelecimento'} está pausado. Fale com o suporte do ${APP_NOME} para reativar. Os agendamentos e clientes continuam guardados.`}
        acao={<Botao titulo="Trocar de estabelecimento" variante="secundaria" onPress={async () => { await escolher(null); router.replace('/escolher'); }} />} />
    </Tela>
  );
}
