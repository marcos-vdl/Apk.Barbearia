import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento } from '@/src/sessao';
import type { Promocao } from '@/src/tipos';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, Cabecalho, Campo, Card, Carregando, Rotulo, Tela, Texto } from '@/src/ui';

type Rascunho = Omit<Promocao, 'id'> & { id?: string };

export default function Promocoes() {
  const { est } = useEstabelecimento();
  const { dados, carregando, recarregar } = useCarregar(() => api.promocoes(est.id), [est.id]);
  const [edit, setEdit] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState('');
  if (carregando && !dados) return <Carregando />;

  const salvar = async () => {
    if (!edit) return;
    if (!edit.titulo.trim()) return setErro('Escreva o título da promoção.');
    try { await api.salvarPromocao(edit); setEdit(null); setErro(''); recarregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
  };

  return (
    <Tela>
      <Cabecalho titulo="Promoções" />
      <Texto suave>Aparecem na tela inicial do app de todos os seus clientes.</Texto>
      {edit ? (
        <Card destaque>
          <Rotulo>{edit.id ? 'Editar' : 'Nova promoção'}</Rotulo>
          <Campo rotulo="Título" value={edit.titulo} onChangeText={t => setEdit({ ...edit, titulo: t })} placeholder="Ex: Terça e quarta: 20% no corte" />
          <Campo rotulo="Detalhes" value={edit.descricao} onChangeText={t => setEdit({ ...edit, descricao: t })} placeholder="Ex: Agende pelo app até as 16h." multiline />
          {erro ? <Aviso texto={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Botao titulo="Salvar" style={{ flex: 1 }} onPress={salvar} />
            <Botao titulo="Cancelar" variante="secundaria" onPress={() => setEdit(null)} />
          </View>
        </Card>
      ) : <Botao titulo="Nova promoção" icone="plus" onPress={() => setEdit({ estabelecimentoId: est.id, titulo: '', descricao: '' })} />}
      {(dados ?? []).map(p => (
        <Card key={p.id} onPress={() => setEdit({ ...p })}>
          <Texto forte>{p.titulo}</Texto>
          {p.descricao ? <Texto pequeno suave>{p.descricao}</Texto> : null}
        </Card>
      ))}
    </Tela>
  );
}
