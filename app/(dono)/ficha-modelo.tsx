import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento } from '@/src/sessao';
import type { PerguntaFicha } from '@/src/tipos';
import { Aviso, Botao, BotaoIcone, Cabecalho, Campo, Card, Carregando, Chip, Tela, Texto } from '@/src/ui';

// Modelos prontos para começar rápido
const MODELOS: Record<string, string[][]> = {
  barbearia: [['Tem alergia a algum produto?', 'texto'], ['Tem sensibilidade na pele do rosto?', 'sim_nao']],
  salao: [['Tem alergia a algum produto químico?', 'sim_nao'], ['Fez química no cabelo nos últimos 3 meses? Qual?', 'texto'], ['Está grávida ou amamentando?', 'sim_nao']],
  estetica: [['Tem alguma alergia? Qual?', 'texto'], ['Está grávida ou amamentando?', 'sim_nao'], ['Usa ácidos ou retinol na pele?', 'sim_nao'],
    ['Toma algum medicamento contínuo?', 'texto'], ['Tem problemas de circulação ou pressão?', 'sim_nao'], ['Tem marcapasso ou prótese metálica?', 'sim_nao']],
};
const novoId = () => Math.random().toString(36).slice(2, 8);

export default function FichaModelo() {
  const { est } = useEstabelecimento();
  const [perguntas, setPerguntas] = useState<PerguntaFicha[] | null>(null);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  useEffect(() => { api.perguntasFicha(est.id).then(setPerguntas); }, [est.id]);
  if (!perguntas) return <Carregando />;

  const mudar = (i: number, p: Partial<PerguntaFicha>) => setPerguntas(perguntas.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const salvar = async () => {
    const limpas = perguntas.filter(p => p.texto.trim());
    try { await api.salvarPerguntas(est.id, limpas); setPerguntas(limpas); setMsg({ t: 'Ficha salva. Clientes novos já respondem estas perguntas.', ok: true }); }
    catch (e) { setMsg({ t: e instanceof Error ? e.message : 'Não foi possível salvar.', ok: false }); }
  };

  return (
    <Tela>
      <Cabecalho titulo="Ficha / anamnese" />
      <Texto suave>O cliente responde no app antes do primeiro atendimento. A equipe vê as respostas na tela de clientes.</Texto>
      {!perguntas.length ? (
        <Botao titulo="Usar perguntas prontas" variante="secundaria" icone="file-text"
          onPress={() => setPerguntas(MODELOS[est.tipo].map(([texto, tipo]) => ({ id: novoId(), texto, tipo: tipo as PerguntaFicha['tipo'] })))} />
      ) : null}
      {perguntas.map((p, i) => (
        <Card key={p.id}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}><Campo rotulo={`Pergunta ${i + 1}`} value={p.texto} onChangeText={t => mudar(i, { texto: t })} multiline /></View>
            <BotaoIcone icone="trash-2" rotulo="Apagar pergunta" onPress={() => setPerguntas(perguntas.filter((_, k) => k !== i))} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip texto="Sim ou não" ativo={p.tipo === 'sim_nao'} onPress={() => mudar(i, { tipo: 'sim_nao' })} />
            <Chip texto="Resposta escrita" ativo={p.tipo === 'texto'} onPress={() => mudar(i, { tipo: 'texto' })} />
          </View>
        </Card>
      ))}
      <Botao titulo="Adicionar pergunta" variante="secundaria" icone="plus" onPress={() => setPerguntas([...perguntas, { id: novoId(), texto: '', tipo: 'sim_nao' }])} />
      {msg ? <Aviso texto={msg.t} tom={msg.ok ? 'sucesso' : 'perigo'} /> : null}
      <Botao titulo="Salvar ficha" onPress={salvar} />
    </Tela>
  );
}
