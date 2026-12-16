import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { dinheiro } from '@/src/dados/datas';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, BotaoIcone, Card, Carregando, Numero, Selo, Subtitulo, Tela, Texto, Titulo, Vazio } from '@/src/ui';

// Pacotes de sessões: comprar (Pix) e ver quantas faltam.
export default function Pacotes() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const [erro, setErro] = useState('');
  const [comprando, setComprando] = useState<string | null>(null);
  const { dados, carregando } = useCarregar(async () => {
    const [pacotes, meus, servicos] = await Promise.all([api.pacotes(est.id), api.pacotesDoCliente(est.id), api.servicos(est.id)]);
    return { pacotes: pacotes.filter(p => p.ativo), meus, servicos };
  }, [est.id]);
  if (carregando && !dados) return <Carregando />;

  const comprar = async (id: string, nome: string) => {
    setErro(''); setComprando(id);
    try {
      const r = await api.comprarPacote(est.id, id);
      router.push({ pathname: '/(cliente)/pagamento', params: { id: `pacote-${r.pacote.id}`, copia: r.pix.copiaECola, valor: String(r.pix.valor), expira: r.pix.expiraEm, nome } });
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível comprar agora.'); }
    finally { setComprando(null); }
  };

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => router.back()} />
        <Titulo>Pacotes</Titulo>
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      {dados?.meus.length ? <Subtitulo>Os seus</Subtitulo> : null}
      {dados?.meus.map(pc => (
        <Card key={pc.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Texto forte style={{ flex: 1 }}>{pc.nome}</Texto>
            <Selo texto={pc.sessoesRestantes ? `Faltam ${pc.sessoesRestantes}` : 'Concluído'} tom={pc.sessoesRestantes ? 'aviso' : 'neutro'} />
          </View>
          <Texto pequeno suave>Válido até {new Date(pc.validade).toLocaleDateString('pt-BR')}</Texto>
        </Card>
      ))}

      <Subtitulo>Disponíveis</Subtitulo>
      {!dados?.pacotes.length ? <Vazio icone="package" titulo="Sem pacotes no momento" texto={`Quando ${est.nome} criar pacotes, eles aparecem aqui.`} /> : null}
      {dados?.pacotes.map(p => {
        const s = dados.servicos.find(x => x.id === p.servicoId);
        const avulso = s ? s.preco * p.sessoes : 0;
        return (
          <Card key={p.id}>
            <Texto forte>{p.nome}</Texto>
            <Texto pequeno suave>{p.sessoes} × {s?.nome ?? vocab.servico.toLowerCase()} · válido por {p.validadeDias} dias</Texto>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
              <Numero cor={cores.primariaTexto}>{dinheiro(p.preco)}</Numero>
              {avulso > p.preco ? <Texto pequeno cor={cores.sucesso}>economia de {dinheiro(avulso - p.preco)}</Texto> : null}
            </View>
            <Botao titulo="Comprar com Pix" onPress={() => comprar(p.id, p.nome)} carregando={comprando === p.id} />
          </Card>
        );
      })}
    </Tela>
  );
}
