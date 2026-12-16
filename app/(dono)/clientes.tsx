import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Avatar, Botao, Campo, Card, Carregando, Chip, Icone, Linha, Rotulo, Selo, Tela, Texto, Titulo, Vazio } from '@/src/ui';

const diasDesde = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 86400000) : null);

// Clientes: busca, quem sumiu, observações, ficha e botão de WhatsApp.
export default function Clientes() {
  const { cores } = useTema();
  const { est } = useEstabelecimento();
  const [busca, setBusca] = useState('');
  const [sumidos, setSumidos] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null);
  const [obs, setObs] = useState('');
  const [aviso, setAviso] = useState('');
  const { dados, carregando, recarregar } = useCarregar(async () => {
    const [clientes, perguntas] = await Promise.all([api.clientes(est.id), api.perguntasFicha(est.id)]);
    return { clientes, perguntas };
  }, [est.id]);
  if (carregando && !dados) return <Carregando />;

  const todos = dados?.clientes ?? [];
  const sumiu = (c: typeof todos[number]) => (diasDesde(c.ultimaVisita) ?? 0) > 40;
  const t = busca.trim().toLowerCase();
  const lista = todos.filter(c => (!sumidos || sumiu(c)) && (!t || c.nome.toLowerCase().includes(t) || (c.telefone ?? '').replace(/\D/g, '').includes(t.replace(/\D/g, '') || '§')));

  const whats = (tel?: string, nome?: string) => {
    if (!tel) return;
    const n = tel.replace(/\D/g, '');
    Linking.openURL(`https://wa.me/55${n}?text=${encodeURIComponent(`Oi, ${nome?.split(' ')[0]}! Aqui é da ${est.nome}.`)}`);
  };

  return (
    <Tela>
      <Titulo>Clientes</Titulo>
      <Campo rotulo="Buscar" value={busca} onChangeText={setBusca} placeholder="Nome ou telefone" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip texto={`Todos · ${todos.length}`} ativo={!sumidos} onPress={() => setSumidos(false)} />
        <Chip texto={`Sumidos · ${todos.filter(sumiu).length}`} ativo={sumidos} onPress={() => setSumidos(true)} />
      </View>
      {sumidos ? <Texto pequeno suave>Clientes que não voltam há mais de 40 dias. Um “oi” no WhatsApp costuma trazer de volta.</Texto> : null}
      {aviso ? <Aviso tom="sucesso" texto={aviso} /> : null}
      {!lista.length ? <Vazio icone="users" titulo="Ninguém por aqui" texto="Os clientes aparecem quando agendam pelo app ou entram pelo seu link." /> : null}

      {lista.map(c => {
        const d = diasDesde(c.ultimaVisita);
        const abertoEste = aberto === c.id;
        return (
          <Card key={c.id}>
            <Pressable accessibilityRole="button" onPress={() => { setAberto(abertoEste ? null : c.id); setObs(c.observacoes ?? ''); setAviso(''); }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar nome={c.nome} />
              <View style={{ flex: 1 }}>
                <Texto forte>{c.nome}</Texto>
                <Texto pequeno suave>{c.atendimentos} atendimentos{d === null ? '' : d === 0 ? ' · veio hoje' : d === 1 ? ' · veio ontem' : ` · último há ${d} dias`}</Texto>
              </View>
              {sumiu(c) ? <Selo texto="Sumido" tom="perigo" /> : null}
              {c.telefone ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Chamar ${c.nome} no WhatsApp`} onPress={() => whats(c.telefone, c.nome)}
                  style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: cores.sucessoSuave, alignItems: 'center', justifyContent: 'center' }}>
                  <Icone nome="message-circle" cor={cores.sucesso} />
                </Pressable>
              ) : null}
            </Pressable>
            {abertoEste ? (
              <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 12 }}>
                {c.telefone ? <Linha rotulo="Telefone" valor={c.telefone} /> : null}
                {c.email ? <Linha rotulo="E-mail" valor={c.email} /> : null}
                <Campo rotulo="Observações (só a equipe vê)" value={obs} onChangeText={setObs} multiline placeholder="Ex: gosta de máquina 2 nas laterais" />
                <Botao pequeno titulo="Salvar observação" onPress={async () => { await api.salvarObservacao(est.id, c.id, obs); setAviso('Observação salva.'); recarregar(); }} />
                {dados?.perguntas.length ? (
                  <View style={{ gap: 6 }}>
                    <Rotulo>Ficha</Rotulo>
                    {c.anamnese ? dados.perguntas.map(p => (
                      <Linha key={p.id} rotulo={p.texto} valor={c.anamnese!.respostas[p.id] ?? '—'} />
                    )) : <Texto suave pequeno>Ainda não preencheu a ficha.</Texto>}
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>
        );
      })}
    </Tela>
  );
}
