import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, type Vinculo } from '@/src/dados/api';
import { useSessao } from '@/src/sessao';
import { useTema } from '@/src/tema';
import { NOMES_TIPO } from '@/src/vocabulario';
import { Aviso, Botao, Campo, Card, Icone, Rotulo, Selo, Subtitulo, Tela, Texto, Titulo } from '@/src/ui';

const PAPEL: Record<string, string> = { dono: 'Dono', profissional: 'Equipe', cliente: 'Cliente' };

// Escolher em qual estabelecimento entrar (ou entrar num novo pelo link).
export default function Escolher() {
  const { cores } = useTema();
  const { usuario, vinculos, escolher, recarregar } = useSessao();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const abrir = async (v: Vinculo) => { await escolher(v); router.replace('/'); };

  const entrarPeloLink = async () => {
    setErro(''); setOcupado(true);
    try {
      const est = await api.buscarEstabelecimento(codigo);
      if (!est) { setErro('Não achamos esse estabelecimento. Confira o link ou o código.'); return; }
      await api.entrarComoCliente(est.id);
      const v = await recarregar();
      const novo = v.find(x => x.estabelecimento.id === est.id) ?? { estabelecimento: est, papel: 'cliente' as const };
      await abrir(novo);
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível entrar.'); }
    finally { setOcupado(false); }
  };

  return (
    <Tela largura={560}>
      <View style={{ gap: 4, marginTop: 8 }}>
        <Texto suave>Olá, {usuario?.nome.split(' ')[0]}</Texto>
        <Titulo>Onde você quer entrar?</Titulo>
      </View>

      {vinculos.map(v => (
        <Card key={`${v.estabelecimento.id}:${v.papel}`} onPress={() => abrir(v)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: v.estabelecimento.cor, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome={v.estabelecimento.tipo === 'barbearia' ? 'scissors' : v.estabelecimento.tipo === 'estetica' ? 'feather' : 'star'} cor="#FFFFFF" />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Subtitulo>{v.estabelecimento.nome}</Subtitulo>
              <Texto pequeno suave>{NOMES_TIPO[v.estabelecimento.tipo]}</Texto>
            </View>
            <Selo texto={PAPEL[v.papel]} tom={v.papel === 'cliente' ? 'neutro' : 'info'} />
            <Icone nome="chevron-right" cor={cores.textoSuave} />
          </View>
        </Card>
      ))}

      <Card>
        <Rotulo>Entrar num estabelecimento</Rotulo>
        <Texto suave pequeno>Cole o link que o estabelecimento mandou (ex: agenda.app/e/studio-bella) ou só o código.</Texto>
        <Campo rotulo="Link ou código" value={codigo} onChangeText={setCodigo} placeholder="studio-bella" autoCapitalize="none" onSubmitEditing={entrarPeloLink} />
        {erro ? <Aviso texto={erro} /> : null}
        <Botao titulo="Entrar" onPress={entrarPeloLink} carregando={ocupado} desativado={!codigo.trim()} />
      </Card>

      <Card>
        <Rotulo>Tem um negócio?</Rotulo>
        <Texto suave>Cadastre sua barbearia, salão ou clínica de estética e receba agendamentos pelo app.</Texto>
        <Botao titulo="Cadastrar meu estabelecimento" variante="secundaria" icone="plus" onPress={() => router.push('/novo-estabelecimento')} />
      </Card>

      <Botao titulo="Sair da conta" variante="fantasma" icone="log-out" onPress={async () => { await escolher(null); await api.sair(); router.replace('/entrar'); }} />
    </Tela>
  );
}
