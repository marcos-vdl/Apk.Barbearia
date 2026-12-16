import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento } from '@/src/sessao';
import type { PerguntaFicha } from '@/src/tipos';
import { Aviso, Botao, BotaoIcone, Campo, Card, Carregando, Chip, Tela, Texto, Titulo } from '@/src/ui';

// Ficha / anamnese: perguntas que o estabelecimento define (saúde, alergias...).
export default function Ficha() {
  const { est } = useEstabelecimento();
  const [perguntas, setPerguntas] = useState<PerguntaFicha[] | null>(null);
  const [resp, setResp] = useState<Record<string, string>>({});
  const [erro, setErro] = useState('');
  const [salvo, setSalvo] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      const [p, f] = await Promise.all([api.perguntasFicha(est.id), api.minhaFicha(est.id)]);
      setPerguntas(p); if (f) setResp(f.respostas);
    })();
  }, [est.id]);

  if (!perguntas) return <Carregando />;
  const salvar = async () => {
    setErro('');
    if (perguntas.some(p => !resp[p.id]?.trim())) return setErro('Responda todas as perguntas (pode escrever “não” quando não se aplicar).');
    setOcupado(true);
    try { await api.salvarFicha(est.id, resp); setSalvo(true); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
    finally { setOcupado(false); }
  };

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => router.back()} />
        <Titulo>Sua ficha</Titulo>
      </View>
      <Texto suave>Só {est.nome} vê essas respostas. Elas ajudam a escolher o produto e o cuidado certo para você.</Texto>
      {perguntas.map((p, i) => (
        <Card key={p.id}>
          <Texto forte>{i + 1}. {p.texto}</Texto>
          {p.tipo === 'sim_nao' ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {['Sim', 'Não'].map(op => <Chip key={op} texto={op} ativo={resp[p.id] === op} onPress={() => setResp({ ...resp, [p.id]: op })} />)}
            </View>
          ) : (
            <Campo rotulo="Resposta" value={resp[p.id] ?? ''} onChangeText={t => setResp({ ...resp, [p.id]: t })} placeholder="Escreva aqui" />
          )}
        </Card>
      ))}
      {erro ? <Aviso texto={erro} /> : null}
      {salvo ? <Aviso tom="sucesso" texto="Ficha salva. Obrigado!" /> : null}
      <Botao titulo="Salvar ficha" onPress={salvar} carregando={ocupado} />
    </Tela>
  );
}
