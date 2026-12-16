import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '@/src/dados/api';
import { useSessao } from '@/src/sessao';
import { CORES_MARCA, useTema } from '@/src/tema';
import type { TipoEstabelecimento } from '@/src/tipos';
import { NOMES_TIPO } from '@/src/vocabulario';
import { Aviso, BotaoIcone, Botao, Campo, Chip, Rotulo, Tela, Texto, Titulo } from '@/src/ui';

const paraSlug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// Cadastro do estabelecimento: quem cria vira o dono.
export default function NovoEstabelecimento() {
  const { cores } = useTema();
  const { recarregar, escolher } = useSessao();
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoEstabelecimento>('barbearia');
  const [cor, setCor] = useState(CORES_MARCA[0]);
  const [slug, setSlug] = useState('');
  const [mexeuSlug, setMexeuSlug] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const link = mexeuSlug ? slug : paraSlug(nome);

  const criar = async () => {
    setErro('');
    if (nome.trim().length < 2) return setErro('Digite o nome do estabelecimento.');
    if (link.length < 3) return setErro('O link precisa ter pelo menos 3 letras.');
    setOcupado(true);
    try {
      const e = await api.criarEstabelecimento({ nome: nome.trim(), tipo, cor, slug: link });
      const v = await recarregar();
      await escolher(v.find(x => x.estabelecimento.id === e.id && x.papel === 'dono') ?? { estabelecimento: e, papel: 'dono' });
      router.replace('/(dono)/ajustes');
    } catch (err) { setErro(err instanceof Error ? err.message : 'Não foi possível cadastrar.'); }
    finally { setOcupado(false); }
  };

  return (
    <Tela largura={560}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => router.back()} />
        <Titulo>Novo estabelecimento</Titulo>
      </View>
      <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Ex: Barbearia 2.0" />
      <View style={{ gap: 8 }}>
        <Rotulo>Tipo</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(NOMES_TIPO) as TipoEstabelecimento[]).map(t => <Chip key={t} texto={NOMES_TIPO[t]} ativo={tipo === t} onPress={() => setTipo(t)} />)}
        </View>
        <Texto pequeno suave>Muda as palavras do app: barbearia fala “barbeiro”; salão e estética falam “profissional” e “procedimento”.</Texto>
      </View>
      <View style={{ gap: 8 }}>
        <Rotulo>Cor da marca</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {CORES_MARCA.map(c => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Cor ${c}`} accessibilityState={{ selected: cor === c }} onPress={() => setCor(c)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: 3, borderColor: cor === c ? cores.texto : 'transparent' }} />
          ))}
        </View>
      </View>
      <Campo rotulo="Link para os clientes" value={link} onChangeText={(t) => { setMexeuSlug(true); setSlug(paraSlug(t)); }} autoCapitalize="none" placeholder="barbearia-2-0" />
      <Texto pequeno suave>Seus clientes entram por …/e/{link || 'seu-link'}. Dá para divulgar no Instagram e no WhatsApp.</Texto>
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Cadastrar" onPress={criar} carregando={ocupado} />
    </Tela>
  );
}
