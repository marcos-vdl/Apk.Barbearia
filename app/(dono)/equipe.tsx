import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import type { Membro } from '@/src/tipos';
import { useCarregar } from '@/src/usarDados';
import { Aviso, Avatar, Botao, Cabecalho, Campo, Card, Carregando, Chip, Rotulo, Selo, SimNao, Tela, Texto } from '@/src/ui';

// Equipe: convidar, comissão e especialidades (o que cada um faz).
export default function Equipe() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const { dados, carregando, recarregar } = useCarregar(async () => {
    const [profs, servicos] = await Promise.all([api.profissionais(est.id), api.servicos(est.id)]);
    return { profs, servicos };
  }, [est.id]);
  const [edit, setEdit] = useState<Membro | null>(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  if (carregando && !dados) return <Carregando />;

  const convidar = async () => {
    setMsg(null);
    if (!nome.trim() || !email.includes('@')) return setMsg({ t: 'Preencha o nome e o e-mail.', ok: false });
    try {
      await api.convidarProfissional(est.id, email, nome.trim());
      setMsg({ t: `Pronto! Quando ${nome.trim()} criar a conta com ${email}, já entra na equipe. Depois marque o que ${nome.trim()} faz.`, ok: true });
      setNome(''); setEmail(''); recarregar();
    } catch (e) { setMsg({ t: e instanceof Error ? e.message : 'Não foi possível convidar.', ok: false }); }
  };
  const salvar = async () => {
    if (!edit) return;
    try { await api.salvarMembro(edit); setEdit(null); recarregar(); }
    catch (e) { setMsg({ t: e instanceof Error ? e.message : 'Não foi possível salvar.', ok: false }); }
  };

  return (
    <Tela>
      <Cabecalho titulo={vocab.profissionais} />
      {msg ? <Aviso texto={msg.t} tom={msg.ok ? 'sucesso' : 'perigo'} /> : null}

      {(dados?.profs ?? []).map(m => {
        const aberto = edit?.id === m.id;
        const pendente = m.userId.startsWith('convite:');
        return (
          <Card key={m.id} destaque={aberto} onPress={aberto ? undefined : () => setEdit({ ...m })}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar nome={m.nome} />
              <View style={{ flex: 1 }}>
                <Texto forte>{m.nome}</Texto>
                <Texto pequeno suave>{m.papel === 'dono' ? 'Dono' : `Comissão ${m.comissaoPct}%`} · {m.atende ? `${m.servicoIds.length} ${vocab.servicos.toLowerCase()}` : 'não atende'}</Texto>
              </View>
              {pendente ? <Selo texto="Convite enviado" tom="aviso" /> : null}
            </View>
            {aberto && edit ? (
              <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 12 }}>
                {m.papel !== 'dono' ? <Campo rotulo="Comissão (%)" value={String(edit.comissaoPct)} keyboardType="number-pad" onChangeText={t => setEdit({ ...edit, comissaoPct: Math.min(100, Number(t.replace(/\D/g, '')) || 0) })} /> : null}
                <Texto forte>Atende clientes?</Texto>
                <SimNao valor={edit.atende} aoMudar={v => setEdit({ ...edit, atende: v })} />
                {edit.atende ? <>
                  <Rotulo>O que faz</Rotulo>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {(dados?.servicos ?? []).map(s => {
                      const tem = edit.servicoIds.includes(s.id);
                      return <Chip key={s.id} texto={s.nome} ativo={tem} icone={tem ? 'check' : undefined}
                        onPress={() => setEdit({ ...edit, servicoIds: tem ? edit.servicoIds.filter(x => x !== s.id) : [...edit.servicoIds, s.id] })} />;
                    })}
                  </View>
                </> : null}
                {m.papel !== 'dono' ? <><Texto forte>Está na equipe?</Texto><SimNao valor={edit.ativo} aoMudar={v => setEdit({ ...edit, ativo: v })} sim="Ativo" nao="Saiu" /></> : null}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Botao titulo="Salvar" style={{ flex: 1 }} onPress={salvar} />
                  <Botao titulo="Fechar" variante="secundaria" onPress={() => setEdit(null)} />
                </View>
              </View>
            ) : null}
          </Card>
        );
      })}

      <Card>
        <Rotulo>Convidar para a equipe</Rotulo>
        <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Ex: Júlia" />
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} placeholder="julia@email.com" autoCapitalize="none" keyboardType="email-address" />
        <Texto pequeno suave>A pessoa baixa o app (ou abre o site) e cria a conta com esse e-mail. Ela vê só a própria agenda e os próprios ganhos.</Texto>
        <Botao titulo="Convidar" icone="user-plus" onPress={convidar} />
      </Card>
    </Tela>
  );
}
