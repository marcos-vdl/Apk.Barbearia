import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { dinheiro, duracaoTexto } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import type { Servico } from '@/src/tipos';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, Cabecalho, Campo, Card, Carregando, Rotulo, Selo, SimNao, Tela, Texto } from '@/src/ui';

type Rascunho = Omit<Servico, 'id'> & { id?: string };

export default function Servicos() {
  const { est, vocab } = useEstabelecimento();
  const { dados, carregando, recarregar } = useCarregar(() => api.servicos(est.id), [est.id]);
  const [edit, setEdit] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState('');
  if (carregando && !dados) return <Carregando />;

  const novo = (): Rascunho => ({ estabelecimentoId: est.id, nome: '', categoria: 'Geral', duracaoMin: 30, preco: 0, exigeSinal: false, ativo: true });
  const salvar = async () => {
    if (!edit) return;
    setErro('');
    if (!edit.nome.trim()) return setErro('Dê um nome.');
    if (edit.duracaoMin < 5) return setErro('A duração precisa ser de pelo menos 5 minutos.');
    try { await api.salvarServico(edit); setEdit(null); recarregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
  };

  const categorias = [...new Set((dados ?? []).map(s => s.categoria))];
  return (
    <Tela>
      <Cabecalho titulo={vocab.servicos} />
      {edit ? (
        <Card destaque>
          <Rotulo>{edit.id ? 'Editar' : 'Novo'}</Rotulo>
          <Campo rotulo="Nome" value={edit.nome} onChangeText={t => setEdit({ ...edit, nome: t })} placeholder="Ex: Coloração" />
          <Campo rotulo="Categoria" value={edit.categoria} onChangeText={t => setEdit({ ...edit, categoria: t })} placeholder="Ex: Cabelo, Unhas, Facial" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Campo rotulo="Duração (min)" value={String(edit.duracaoMin)} keyboardType="number-pad" onChangeText={t => setEdit({ ...edit, duracaoMin: Number(t.replace(/\D/g, '')) || 0 })} /></View>
            <View style={{ flex: 1 }}><Campo rotulo="Preço (R$)" value={String(edit.preco).replace('.', ',')} keyboardType="decimal-pad" onChangeText={t => setEdit({ ...edit, preco: Number(t.replace(',', '.').replace(/[^\d.]/g, '')) || 0 })} /></View>
          </View>
          <Texto forte>Exige sinal por Pix?</Texto>
          <SimNao valor={edit.exigeSinal} aoMudar={v => setEdit({ ...edit, exigeSinal: v })} />
          <Texto forte>Aparece para o cliente?</Texto>
          <SimNao valor={edit.ativo} aoMudar={v => setEdit({ ...edit, ativo: v })} />
          {erro ? <Aviso texto={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Botao titulo="Salvar" style={{ flex: 1 }} onPress={salvar} />
            <Botao titulo="Cancelar" variante="secundaria" onPress={() => setEdit(null)} />
          </View>
        </Card>
      ) : <Botao titulo={`Novo ${vocab.servico.toLowerCase()}`} icone="plus" onPress={() => setEdit(novo())} />}

      {categorias.map(cat => (
        <View key={cat} style={{ gap: 8 }}>
          <Rotulo>{cat}</Rotulo>
          {(dados ?? []).filter(s => s.categoria === cat).map(s => (
            <Card key={s.id} onPress={() => setEdit({ ...s })}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Texto forte>{s.nome}</Texto>
                  <Texto pequeno suave>{duracaoTexto(s.duracaoMin)} · {dinheiro(s.preco)}</Texto>
                </View>
                {s.exigeSinal ? <Selo texto="Sinal" tom="aviso" /> : null}
                {!s.ativo ? <Selo texto="Oculto" /> : null}
              </View>
            </Card>
          ))}
        </View>
      ))}
    </Tela>
  );
}
