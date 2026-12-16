import { router } from 'expo-router';
import { Linking, View } from 'react-native';
import { api } from '@/src/dados/api';
import { dataHoraCurta, dinheiro, duracaoTexto, hhmm, nomeDoDia } from '@/src/dados/datas';
import { useEstabelecimento, useSessao } from '@/src/sessao';
import { useTema } from '@/src/tema';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Botao, Card, Carregando, Icone, Numero, Rotulo, Selo, Subtitulo, Tela, Texto, Titulo } from '@/src/ui';

export default function InicioCliente() {
  const { cores } = useTema();
  const { usuario } = useSessao();
  const { est, vocab } = useEstabelecimento();
  const { dados, carregando, erro } = useCarregar(async () => {
    const [ags, servicos, promocoes, pacotes, perguntas, ficha] = await Promise.all([
      api.meusAgendamentos(est.id), api.servicos(est.id), api.promocoes(est.id), api.pacotesDoCliente(est.id),
      api.perguntasFicha(est.id), api.minhaFicha(est.id),
    ]);
    const proximo = ags.filter(a => ['reservado', 'confirmado'].includes(a.status) && new Date(a.fim) > new Date())
      .sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
    return { proximo, servicos: servicos.filter(s => s.ativo), promocoes, pacotes: pacotes.filter(p => p.sessoesRestantes > 0), fichaPendente: perguntas.length > 0 && !ficha };
  }, [est.id]);

  if (carregando && !dados) return <Carregando />;
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const p = dados?.proximo;

  return (
    <Tela>
      <View style={{ gap: 2 }}>
        <Texto suave>{saudacao}, {usuario?.nome.split(' ')[0]} · {est.nome}</Texto>
        <Titulo>{p ? 'Seu próximo horário' : vocab.saudacao}</Titulo>
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      {p ? (
        <View style={{ backgroundColor: cores.primaria, borderRadius: 22, padding: 18, gap: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Rotulo cor={cores.sobrePrimaria}>{nomeDoDia(new Date(p.inicio))}</Rotulo>
            <View style={{ backgroundColor: cores.sobrePrimaria, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Texto pequeno forte cor={cores.primaria}>
                {p.status === 'reservado' ? 'Aguardando Pix' : p.pagamento === 'local' ? 'Pagar no local' : p.pagamento === 'pacote' ? 'Pacote' : 'Pago'}
              </Texto>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
            <Numero tamanho={50} cor={cores.sobrePrimaria}>{hhmm(new Date(p.inicio))}</Numero>
            <View style={{ flex: 1, paddingBottom: 6 }}>
              <Texto forte cor={cores.sobrePrimaria}>{dataHoraCurta(p.inicio).split(' às')[0]}</Texto>
              <Texto cor={cores.sobrePrimaria}>{p.servicoNome} com {p.profissionalNome}</Texto>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {p.status === 'reservado'
              ? <Botao titulo="Pagar agora" variante="secundaria" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/(cliente)/pagamento', params: { id: p.id } })} />
              : <Botao titulo="Ver detalhes" variante="secundaria" style={{ flex: 1 }} onPress={() => router.push('/(cliente)/horarios')} />}
            {est.endereco ? <Botao titulo="Como chegar" variante="secundaria" icone="map-pin" style={{ flex: 1 }}
              onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${est.endereco} ${est.nome}`)}`)} /> : null}
          </View>
        </View>
      ) : (
        <Card destaque onPress={() => router.push('/(cliente)/agendar')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: cores.primaria, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome="message-circle" cor={cores.sobrePrimaria} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto forte>Marcar um horário</Texto>
              <Texto pequeno suave>Responda 3 perguntas e pronto.</Texto>
            </View>
            <Icone nome="chevron-right" cor={cores.textoSuave} />
          </View>
        </Card>
      )}

      {dados?.fichaPendente ? (
        <Card onPress={() => router.push('/(cliente)/ficha')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icone nome="clipboard" cor={cores.info} />
            <View style={{ flex: 1 }}>
              <Texto forte>Preencha sua ficha</Texto>
              <Texto pequeno suave>Leva 1 minuto e deixa o atendimento mais seguro.</Texto>
            </View>
            <Icone nome="chevron-right" cor={cores.textoSuave} />
          </View>
        </Card>
      ) : null}

      {dados?.pacotes.length ? (
        <View style={{ gap: 10 }}>
          <Subtitulo>Seus pacotes</Subtitulo>
          {dados.pacotes.map(pc => (
            <Card key={pc.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Texto forte style={{ flex: 1 }}>{pc.nome}</Texto>
                <Selo texto={`${pc.sessoesRestantes} de ${pc.sessoesTotal}`} tom="aviso" />
              </View>
              <View style={{ height: 8, backgroundColor: cores.superficie2, borderRadius: 6, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${(1 - pc.sessoesRestantes / pc.sessoesTotal) * 100}%`, backgroundColor: cores.primaria }} />
              </View>
              <Texto pequeno suave>Faltam {pc.sessoesRestantes} sessões · válido até {new Date(pc.validade).toLocaleDateString('pt-BR')}</Texto>
            </Card>
          ))}
        </View>
      ) : null}

      {dados?.promocoes.map(pr => (
        <Card key={pr.id}>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: cores.primariaSuave, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome="tag" cor={cores.primariaTexto} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto forte>{pr.titulo}</Texto>
              <Texto pequeno suave>{pr.descricao}</Texto>
            </View>
          </View>
        </Card>
      ))}

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Subtitulo>{vocab.servicos}</Subtitulo>
          <Botao titulo="Pacotes" variante="fantasma" pequeno onPress={() => router.push('/(cliente)/pacotes')} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {dados?.servicos.map(s => (
            <Card key={s.id} style={{ flexBasis: '46%', flexGrow: 1, gap: 4 }} onPress={() => router.push({ pathname: '/(cliente)/agendar', params: { servico: s.id } })}>
              <Texto forte>{s.nome}</Texto>
              <Texto pequeno suave>{duracaoTexto(s.duracaoMin)}{s.exigeSinal ? ' · com sinal' : ''}</Texto>
              <Numero tamanho={20} cor={cores.primariaTexto}>{dinheiro(s.preco)}</Numero>
            </Card>
          ))}
        </View>
      </View>
    </Tela>
  );
}
