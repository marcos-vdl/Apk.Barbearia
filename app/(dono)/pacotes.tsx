import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { dinheiro } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import type { Pacote } from '@/src/tipos';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, Cabecalho, Campo, Card, Carregando, Chip, Rotulo, Selo, SimNao, Tela, Texto } from '@/src/ui';

type Rascunho = Omit<Pacote, 'id'> & { id?: string };

// Pacotes de sessões (ex: 10 drenagens). O cliente compra pelo app com Pix.
export default function PacotesDono() {
  const { est, vocab } = useEstabelecimento();
  const { dados, carregando, recarregar } = useCarregar(async () => {
    const [pacotes, servicos] = await Promise.all([api.pacotes(est.id), api.servicos(est.id)]);
    return { pacotes, servicos };
  }, [est.id]);
  const [edit, setEdit] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState('');
  if (carregando && !dados) return <Carregando />;
  const servicos = dados?.servicos ?? [];

  const salvar = async () => {
    if (!edit) return;
    setErro('');
    if (!edit.nome.trim() || !edit.servicoId) return setErro('Dê um nome e escolha o serviço.');
    if (edit.sessoes < 1 || edit.preco <= 0) return setErro('Preencha o número de sessões e o preço.');
    try { await api.salvarPacote(edit); setEdit(null); recarregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
  };
  const sv = edit ? servicos.find(s => s.id === edit.servicoId) : undefined;

  return (
    <Tela>
      <Cabecalho titulo="Pacotes" />
      {edit ? (
        <Card destaque>
          <Rotulo>{edit.id ? 'Editar pacote' : 'Novo pacote'}</Rotulo>
          <Campo rotulo="Nome" value={edit.nome} onChangeText={t => setEdit({ ...edit, nome: t })} placeholder="Ex: 10 sessões de drenagem" />
          <Rotulo>{vocab.servico}</Rotulo>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {servicos.map(s => <Chip key={s.id} texto={s.nome} ativo={edit.servicoId === s.id} onPress={() => setEdit({ ...edit, servicoId: s.id })} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Campo rotulo="Sessões" value={String(edit.sessoes)} keyboardType="number-pad" onChangeText={t => setEdit({ ...edit, sessoes: Number(t.replace(/\D/g, '')) || 0 })} /></View>
            <View style={{ flex: 1 }}><Campo rotulo="Preço (R$)" value={String(edit.preco).replace('.', ',')} keyboardType="decimal-pad" onChangeText={t => setEdit({ ...edit, preco: Number(t.replace(',', '.').replace(/[^\d.]/g, '')) || 0 })} /></View>
            <View style={{ flex: 1 }}><Campo rotulo="Validade (dias)" value={String(edit.validadeDias)} keyboardType="number-pad" onChangeText={t => setEdit({ ...edit, validadeDias: Number(t.replace(/\D/g, '')) || 0 })} /></View>
          </View>
          {sv && edit.sessoes ? <Texto pequeno suave>Avulso sairia {dinheiro(sv.preco * edit.sessoes)}. {edit.preco < sv.preco * edit.sessoes ? `Cliente economiza ${dinheiro(sv.preco * edit.sessoes - edit.preco)}.` : ''}</Texto> : null}
          <Texto forte>À venda?</Texto>
          <SimNao valor={edit.ativo} aoMudar={v => setEdit({ ...edit, ativo: v })} />
          {erro ? <Aviso texto={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Botao titulo="Salvar" style={{ flex: 1 }} onPress={salvar} />
            <Botao titulo="Cancelar" variante="secundaria" onPress={() => setEdit(null)} />
          </View>
        </Card>
      ) : <Botao titulo="Novo pacote" icone="plus" onPress={() => setEdit({ estabelecimentoId: est.id, nome: '', servicoId: servicos[0]?.id ?? '', sessoes: 10, preco: 0, validadeDias: 90, ativo: true })} />}

      {(dados?.pacotes ?? []).map(p => (
        <Card key={p.id} onPress={() => setEdit({ ...p })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Texto forte>{p.nome}</Texto>
              <Texto pequeno suave>{p.sessoes} sessões · {dinheiro(p.preco)} · {p.validadeDias} dias</Texto>
            </View>
            {!p.ativo ? <Selo texto="Fora de venda" /> : null}
          </View>
        </Card>
      ))}
    </Tela>
  );
}
