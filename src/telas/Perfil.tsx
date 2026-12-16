import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { APP_NOME, MODO_DEMO } from '../config';
import { api } from '../dados/api';
import { reiniciarDemo } from '../dados/demo';
import { useEstabelecimento, useSessao } from '../sessao';
import { useTema, type PreferenciaTema } from '../tema';
import { Avatar, Botao, Card, Chip, Rotulo, Subtitulo, Tela, Texto, Titulo } from '../ui';

const PAPEL = { dono: 'Dono', profissional: 'Equipe', cliente: 'Cliente' };

// Perfil: tema claro/escuro, trocar de estabelecimento e sair. Igual para os três painéis.
export default function Perfil() {
  const { preferencia, setPreferencia } = useTema();
  const { usuario, vinculos, escolher } = useSessao();
  const { est, papel } = useEstabelecimento();

  return (
    <Tela>
      <Titulo>Perfil</Titulo>
      <Card>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Avatar nome={usuario?.nome ?? '?'} tamanho={56} ativo />
          <View style={{ flex: 1 }}>
            <Subtitulo>{usuario?.nome}</Subtitulo>
            <Texto suave pequeno>{usuario?.email}</Texto>
            <Texto suave pequeno>{PAPEL[papel]} em {est.nome}</Texto>
          </View>
        </View>
      </Card>

      <View style={{ gap: 10 }}>
        <Rotulo>Aparência</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {([['sistema', 'Igual ao celular', 'smartphone'], ['claro', 'Claro', 'sun'], ['escuro', 'Escuro', 'moon']] as const).map(([v, t, i]) => (
            <Chip key={v} texto={t} icone={i} ativo={preferencia === v} onPress={() => setPreferencia(v as PreferenciaTema)} />
          ))}
        </View>
      </View>

      {est.telefone || est.endereco ? (
        <Card>
          <Rotulo>{est.nome}</Rotulo>
          {est.endereco ? <Texto>{est.endereco}</Texto> : null}
          {est.telefone ? <Botao pequeno variante="secundaria" icone="phone" titulo={est.telefone} onPress={() => Linking.openURL(`tel:${est.telefone!.replace(/\D/g, '')}`)} /> : null}
        </Card>
      ) : null}

      <Botao titulo={vinculos.length > 1 ? 'Trocar de estabelecimento' : 'Entrar em outro estabelecimento'} variante="secundaria" icone="repeat"
        onPress={async () => { router.replace('/escolher'); await escolher(null); }} />
      <Botao titulo="Sair da conta" variante="perigo" icone="log-out" onPress={async () => { router.replace('/entrar'); await escolher(null); await api.sair(); }} />
      {MODO_DEMO ? <Botao titulo="Recomeçar a demonstração" variante="fantasma" icone="refresh-cw" onPress={async () => { await escolher(null); await reiniciarDemo(); router.replace('/entrar'); }} /> : null}
      <Texto pequeno suave style={{ textAlign: 'center' }}>{APP_NOME}{MODO_DEMO ? ' · modo demonstração' : ''}</Texto>
    </Tela>
  );
}
