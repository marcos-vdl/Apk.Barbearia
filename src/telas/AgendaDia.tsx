import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '../dados/api';
import { ddmm, dinheiro, hhmm, inicioDoDia, minutosDe, nomeDoDia, somarDias, somarMin } from '../dados/datas';
import { useEstabelecimento, useSessao } from '../sessao';
import { useTema } from '../tema';
import type { Agendamento, Bloqueio, StatusAgendamento } from '../tipos';
import { useCarregar } from '../usarDados';
import { Aviso, Avatar, Botao, BotaoIcone, Card, Carregando, Chip, Kpi, Numero, Rotulo, Selo, Subtitulo, Tela, Texto, Titulo, Vazio } from '../ui';

const STATUS: Record<StatusAgendamento, [string, 'sucesso' | 'aviso' | 'perigo' | 'neutro' | 'info']> = {
  reservado: ['Aguardando Pix', 'aviso'], confirmado: ['Confirmado', 'info'], concluido: ['Feito', 'neutro'], cancelado: ['Cancelado', 'perigo'], falta: ['Faltou', 'perigo'],
};
const pagTexto = (a: Agendamento) => a.pagamento === 'pacote' ? 'Pacote' : a.valorPago >= a.preco ? 'Pago' : a.valorPago > 0 ? 'Sinal pago' : 'No local';

// Agenda do dia. Dono vê todos (com filtro); profissional vê só a dele.
export default function AgendaDia({ soMinha }: { soMinha?: boolean }) {
  const { cores } = useTema();
  const { usuario } = useSessao();
  const { est, membroId, vocab } = useEstabelecimento();
  const [dia, setDia] = useState(inicioDoDia(new Date()));
  const [filtro, setFiltro] = useState<string | null>(soMinha ? membroId ?? null : null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [bloqueando, setBloqueando] = useState(false);
  const [erro, setErro] = useState('');

  const { dados, carregando, recarregar } = useCarregar(async () => {
    const [ags, profs, clientes, bloqueios] = await Promise.all([
      api.agendamentosPeriodo(est.id, dia, somarDias(dia, 1), soMinha ? membroId : undefined),
      api.profissionais(est.id), api.clientes(est.id).catch(() => []), api.bloqueios(est.id, dia, somarDias(dia, 1)),
    ]);
    return { ags: ags.filter(a => a.clienteId && a.status !== 'cancelado'), profs, clientes, bloqueios };
  }, [est.id, dia.getTime(), soMinha, membroId]);

  if (carregando && !dados) return <Carregando />;
  const profs = (dados?.profs ?? []).filter(p => p.atende);
  const lista = (dados?.ags ?? []).filter(a => !filtro || a.profissionalId === filtro);
  const bloqueios = (dados?.bloqueios ?? []).filter(b => !filtro || b.membroId === filtro);
  const eu = profs.find(p => p.id === membroId);
  const previsto = lista.filter(a => a.status !== 'falta').reduce((s, a) => s + a.preco, 0);
  const recebido = lista.reduce((s, a) => s + a.valorPago, 0);
  const feitos = lista.filter(a => a.status === 'concluido').length;
  const minhaParte = lista.filter(a => a.status === 'concluido').reduce((s, a) => s + a.preco * (eu?.comissaoPct ?? 0) / 100, 0);
  const agora = Date.now();
  const proximo = lista.find(a => ['confirmado', 'reservado'].includes(a.status) && new Date(a.fim).getTime() > agora);
  const ehHoje = dia.getTime() === inicioDoDia(new Date()).getTime();

  const mudar = async (a: Agendamento, s: StatusAgendamento) => {
    setErro('');
    try { await api.mudarStatus(a.id, s); setAberto(null); recarregar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível atualizar.'); }
  };

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1 }}>
          {soMinha ? <Selo texto={`${vocab.profissional} da equipe`} tom="info" /> : <Rotulo cor={cores.primariaTexto}>Painel de {est.nome}</Rotulo>}
          <Titulo>{soMinha && ehHoje ? `Olá, ${usuario?.nome.split(' ')[0]}` : `${nomeDoDia(dia)}, ${ddmm(dia)}`}</Titulo>
        </View>
        <BotaoIcone icone="chevron-left" rotulo="Dia anterior" onPress={() => setDia(somarDias(dia, -1))} />
        <BotaoIcone icone="chevron-right" rotulo="Próximo dia" onPress={() => setDia(somarDias(dia, 1))} />
      </View>
      {erro ? <Aviso texto={erro} /> : null}

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {soMinha ? <>
          <Kpi valor={`${feitos} de ${lista.filter(a => a.status !== 'falta').length}`} rotulo="atendidos" />
          <Kpi valor={dinheiro(minhaParte)} rotulo="sua parte" cor={cores.sucesso} />
          <Kpi valor={`${eu?.comissaoPct ?? 0}%`} rotulo="sua comissão" />
        </> : <>
          <Kpi valor={String(lista.filter(a => a.status !== 'falta').length)} rotulo="atendimentos" />
          <Kpi valor={dinheiro(previsto)} rotulo="previsto" cor={cores.primariaTexto} />
          <Kpi valor={dinheiro(recebido)} rotulo="já recebido" cor={cores.sucesso} />
        </>}
      </View>

      {!soMinha && profs.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip texto="Todos" ativo={!filtro} onPress={() => setFiltro(null)} />
          {profs.map(p => <Chip key={p.id} texto={p.nome} ativo={filtro === p.id} onPress={() => setFiltro(p.id)} />)}
        </View>
      ) : null}

      {soMinha && ehHoje && proximo ? (() => {
        const cli = dados?.clientes.find(c => c.id === proximo.clienteId);
        const min = Math.round((new Date(proximo.inicio).getTime() - agora) / 60000);
        return (
          <Card destaque>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Rotulo cor={cores.primariaTexto}>{min > 0 ? `Próximo · em ${min} min` : 'Atendendo agora'}</Rotulo>
              <Selo texto={pagTexto(proximo)} tom={proximo.valorPago >= proximo.preco ? 'sucesso' : 'aviso'} />
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Avatar nome={proximo.clienteNome} tamanho={48} />
              <View style={{ flex: 1 }}>
                <Texto forte>{proximo.clienteNome} · {hhmm(new Date(proximo.inicio))}</Texto>
                <Texto pequeno suave>{proximo.servicoNome} · {dinheiro(proximo.preco)}{cli ? ` · ${cli.atendimentos + 1}ª visita` : ''}</Texto>
                {cli?.observacoes ? <Texto pequeno cor={cores.primariaTexto}>{cli.observacoes}</Texto> : null}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Botao pequeno variante="secundaria" titulo="Faltou" style={{ flex: 1 }} onPress={() => mudar(proximo, 'falta')} />
              <Botao pequeno titulo="Concluir e receber" style={{ flex: 2 }} onPress={() => mudar(proximo, 'concluido')} />
            </View>
          </Card>
        );
      })() : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Subtitulo>{soMinha ? 'Minha agenda' : 'Agenda'}</Subtitulo>
        <Botao pequeno variante="secundaria" icone="slash" titulo="Bloquear horário" onPress={() => setBloqueando(!bloqueando)} />
      </View>

      {bloqueando ? <FormBloqueio dia={dia} profs={soMinha && eu ? [eu] : profs} inicial={filtro ?? membroId ?? profs[0]?.id}
        aoSalvar={() => { setBloqueando(false); recarregar(); }} /> : null}

      {!lista.length && !bloqueios.length ? <Vazio titulo="Agenda livre" texto="Nenhum horário marcado neste dia." /> : null}

      {[...lista.map(a => ({ t: a.inicio, a, b: undefined as Bloqueio | undefined })), ...bloqueios.map(b => ({ t: b.inicio, a: undefined as Agendamento | undefined, b }))].sort((x, y) => x.t.localeCompare(y.t)).map(item => {
        if (item.b) {
          const b = item.b;
          return (
            <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: cores.borda }}>
              <Numero tamanho={18}>{hhmm(new Date(b.inicio))}</Numero>
              <Texto suave style={{ flex: 1 }}>{b.motivo} até {hhmm(new Date(b.fim))}{!soMinha ? ` · ${profs.find(p => p.id === b.membroId)?.nome ?? ''}` : ''}</Texto>
              <Selo texto="Bloqueado" tom="perigo" />
            </View>
          );
        }
        const a = item.a!;
        const [txt, tom] = STATUS[a.status];
        const prof = profs.find(p => p.id === a.profissionalId);
        const passou = a.status === 'concluido' || a.status === 'falta';
        return (
          <Pressable key={a.id} accessibilityRole="button" onPress={() => setAberto(aberto === a.id ? null : a.id)}
            style={{ backgroundColor: passou ? 'transparent' : cores.superficie, borderWidth: 1, borderColor: cores.borda, borderRadius: 14, padding: 12, gap: 10, opacity: passou ? 0.75 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Numero tamanho={18}>{hhmm(new Date(a.inicio))}</Numero>
              <View style={{ width: 4, height: 34, borderRadius: 2, backgroundColor: prof ? cores.primaria : cores.borda }} />
              <View style={{ flex: 1 }}>
                <Texto forte numberOfLines={1}>{a.clienteNome}</Texto>
                <Texto pequeno suave numberOfLines={1}>{a.servicoNome}{!soMinha ? ` · ${a.profissionalNome}` : ''} · {pagTexto(a)}</Texto>
              </View>
              <Selo texto={txt} tom={tom} />
            </View>
            {aberto === a.id && !passou ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Botao pequeno titulo="Concluir" onPress={() => mudar(a, 'concluido')} />
                <Botao pequeno variante="secundaria" titulo="Faltou" onPress={() => mudar(a, 'falta')} />
                <Botao pequeno variante="perigo" titulo="Cancelar" onPress={() => mudar(a, 'cancelado')} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </Tela>
  );
}

function FormBloqueio({ dia, profs, inicial, aoSalvar }: { dia: Date; profs: { id: string; nome: string }[]; inicial?: string; aoSalvar: () => void }) {
  const { est } = useEstabelecimento();
  const [quem, setQuem] = useState(inicial ?? profs[0]?.id);
  const [hora, setHora] = useState('12:00');
  const [dur, setDur] = useState(60);
  const [motivo, setMotivo] = useState('Almoço');
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (!/^\d{1,2}:\d{2}$/.test(hora)) return setErro('Use o formato 14:30.');
    const inicio = dur === 0 ? dia : somarMin(dia, minutosDe(hora));
    const fim = dur === 0 ? somarDias(dia, 1) : somarMin(inicio, dur);
    try { await api.bloquear({ estabelecimentoId: est.id, membroId: quem!, inicio: inicio.toISOString(), fim: fim.toISOString(), motivo }); aoSalvar(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível bloquear.'); }
  };
  return (
    <Card>
      {profs.length > 1 ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{profs.map(p => <Chip key={p.id} texto={p.nome} ativo={quem === p.id} onPress={() => setQuem(p.id)} />)}</View> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {[['Almoço', 60], ['1 hora', 60], ['2 horas', 120], ['Dia todo', 0]].map(([t, d]) => (
          <Chip key={t as string} texto={t as string} ativo={motivo === t || (t !== 'Almoço' && dur === d && motivo !== 'Almoço')} onPress={() => { setDur(d as number); setMotivo(t === 'Almoço' ? 'Almoço' : t === 'Dia todo' ? 'Folga' : 'Bloqueado'); }} />
        ))}
      </View>
      {dur !== 0 ? <CampoHora valor={hora} aoMudar={setHora} /> : null}
      {erro ? <Aviso texto={erro} /> : null}
      <Botao titulo="Bloquear" onPress={salvar} />
    </Card>
  );
}

function CampoHora({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const horas = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {horas.map(h => <Chip key={h} texto={h} ativo={valor === h} onPress={() => aoMudar(h)} />)}
    </View>
  );
}
