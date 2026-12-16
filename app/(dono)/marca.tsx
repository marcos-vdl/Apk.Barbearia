import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { api } from '@/src/dados/api';
import { useEstabelecimento, useSessao } from '@/src/sessao';
import { CORES_MARCA, useTema } from '@/src/tema';
import type { Estabelecimento, TipoEstabelecimento } from '@/src/tipos';
import { NOMES_TIPO } from '@/src/vocabulario';
import { Aviso, Botao, Cabecalho, Campo, Chip, Rotulo, Tela, Texto } from '@/src/ui';

export default function Marca() {
  const { cores } = useTema();
  const { est } = useEstabelecimento();
  const { recarregar, escolher } = useSessao();
  const [e, setE] = useState<Estabelecimento>(est);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  useEffect(() => setE(est), [est]);
  const set = (k: keyof Estabelecimento, v: unknown) => setE({ ...e, [k]: v });

  const salvar = async () => {
    setMsg(null);
    try {
      await api.salvarEstabelecimento(e);
      const v = await recarregar();
      await escolher(v.find(x => x.estabelecimento.id === e.id && x.papel === 'dono') ?? null);
      setMsg({ t: 'Salvo.', ok: true });
    } catch (err) { setMsg({ t: err instanceof Error ? err.message : 'Não foi possível salvar.', ok: false }); }
  };

  return (
    <Tela>
      <Cabecalho titulo="Marca e dados" />
      <Campo rotulo="Nome" value={e.nome} onChangeText={t => set('nome', t)} />
      <View style={{ gap: 8 }}>
        <Rotulo>Tipo</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(NOMES_TIPO) as TipoEstabelecimento[]).map(t => <Chip key={t} texto={NOMES_TIPO[t]} ativo={e.tipo === t} onPress={() => set('tipo', t)} />)}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Rotulo>Cor da marca</Rotulo>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {CORES_MARCA.map(c => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Cor ${c}`} accessibilityState={{ selected: e.cor === c }} onPress={() => set('cor', c)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: 3, borderColor: e.cor === c ? cores.texto : 'transparent' }} />
          ))}
        </View>
      </View>
      <Campo rotulo="Endereço" value={e.endereco ?? ''} onChangeText={t => set('endereco', t)} placeholder="Rua, número, bairro" />
      <Campo rotulo="Telefone / WhatsApp" value={e.telefone ?? ''} onChangeText={t => set('telefone', t)} keyboardType="phone-pad" />
      <Campo rotulo="Chave Pix (aparece para o cliente)" value={e.chavePix ?? ''} onChangeText={t => set('chavePix', t)} autoCapitalize="none" />
      <Campo rotulo="Intervalo da agenda (minutos)" value={String(e.intervaloMin)} onChangeText={t => set('intervaloMin', Number(t.replace(/\D/g, '')) || 0)} keyboardType="number-pad" />
      <Texto pequeno suave>De quanto em quanto tempo os horários aparecem. Ex: 20 = 9:00, 9:20, 9:40.</Texto>
      <Campo rotulo="Sinal por Pix (% do valor)" value={String(e.sinalPercentual)} onChangeText={t => set('sinalPercentual', Math.min(100, Number(t.replace(/\D/g, '')) || 0))} keyboardType="number-pad" />
      <Texto pequeno suave>Vale para os serviços marcados como “exige sinal” (coloração, procedimentos longos...).</Texto>
      {msg ? <Aviso texto={msg.t} tom={msg.ok ? 'sucesso' : 'perigo'} /> : null}
      <Botao titulo="Salvar" onPress={salvar} />
    </Tela>
  );
}
