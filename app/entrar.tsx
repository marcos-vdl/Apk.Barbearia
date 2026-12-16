import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { APP_NOME, MODO_DEMO } from '@/src/config';
import { api } from '@/src/dados/api';
import { FONTES, useTema } from '@/src/tema';
import type { Papel } from '@/src/tipos';
import { Aviso, Botao, Campo, Icone, Tela, Texto } from '@/src/ui';

export default function Entrar() {
  const { cores } = useTema();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState<string | null>(null);

  const rodar = async (qual: string, fn: () => Promise<void>) => {
    setErro(''); setAviso(''); setOcupado(qual);
    try { await fn(); router.replace('/'); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível entrar.'); }
    finally { setOcupado(null); }
  };

  const enviar = () => {
    if (!email.includes('@')) return setErro('Digite um e-mail válido.');
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 letras ou números.');
    if (modo === 'cadastrar') {
      if (nome.trim().length < 2) return setErro('Digite seu nome.');
      return rodar('email', async () => {
        await api.cadastrar(nome.trim(), email, senha, telefone);
        if (!MODO_DEMO) setAviso('Conta criada. Se pedir confirmação, abra o link que enviamos para o seu e-mail.');
      });
    }
    return rodar('email', () => api.entrar(email, senha));
  };

  const demo = (p: Papel) => rodar(p, () => api.entrarDemo!(p));

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Tela largura={460}>
        <View style={{ alignItems: 'center', gap: 12, marginTop: 36, marginBottom: 8 }}>
          <View style={{ width: 84, height: 84, borderRadius: 24, backgroundColor: cores.superficie, borderWidth: 1, borderColor: cores.borda, alignItems: 'center', justifyContent: 'center' }}>
            <Icone nome="scissors" tamanho={40} cor={cores.primariaTexto} />
          </View>
          <Text accessibilityRole="header" style={{ fontFamily: FONTES.tituloForte, fontSize: 34, letterSpacing: 3, color: cores.primariaTexto }}>{APP_NOME.toUpperCase()}</Text>
          <Texto suave style={{ textAlign: 'center' }}>Agenda de barbearia, salão e estética: seu horário em poucos toques.</Texto>
        </View>

        {modo === 'cadastrar' ? <>
          <Campo rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Como quer ser chamado" autoComplete="name" />
          <Campo rotulo="Celular (opcional)" value={telefone} onChangeText={setTelefone} placeholder="(62) 99999-0000" keyboardType="phone-pad" autoComplete="tel" />
        </> : null}
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Campo rotulo="Senha" value={senha} onChangeText={setSenha} placeholder="Sua senha" secureTextEntry autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'} onSubmitEditing={enviar} />

        {erro ? <Aviso texto={erro} /> : null}
        {aviso ? <Aviso texto={aviso} tom="sucesso" /> : null}

        <Botao titulo={modo === 'entrar' ? 'Entrar' : 'Criar conta'} onPress={enviar} carregando={ocupado === 'email'} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: cores.borda }} />
          <Texto pequeno suave>ou continue com</Texto>
          <View style={{ flex: 1, height: 1, backgroundColor: cores.borda }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Botao titulo="Google" variante="secundaria" icone="globe" style={{ flex: 1 }} carregando={ocupado === 'google'} onPress={() => rodar('google', () => api.entrarComProvedor('google'))} />
          <Botao titulo="Apple" variante="secundaria" icone="smartphone" style={{ flex: 1 }} carregando={ocupado === 'apple'} onPress={() => rodar('apple', () => api.entrarComProvedor('apple'))} />
        </View>

        <Pressable accessibilityRole="button" onPress={() => { setModo(modo === 'entrar' ? 'cadastrar' : 'entrar'); setErro(''); }} style={{ alignItems: 'center', paddingVertical: 10 }}>
          <Texto suave>
            {modo === 'entrar' ? 'Ainda não tem conta? ' : 'Já tem conta? '}
            <Text style={{ fontFamily: FONTES.textoForte, color: cores.primariaTexto }}>{modo === 'entrar' ? 'Cadastre-se' : 'Entrar'}</Text>
          </Texto>
        </Pressable>

        {MODO_DEMO ? (
          <View style={{ gap: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: cores.borda, borderRadius: 16, padding: 14 }}>
            <Texto forte>Modo demonstração</Texto>
            <Texto pequeno suave>O banco ainda não está configurado. Entre com um dos acessos de exemplo para ver cada lado do app:</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Botao pequeno variante="secundaria" titulo="Cliente" icone="user" onPress={() => demo('cliente')} carregando={ocupado === 'cliente'} />
              <Botao pequeno variante="secundaria" titulo="Profissional" icone="scissors" onPress={() => demo('profissional')} carregando={ocupado === 'profissional'} />
              <Botao pequeno variante="secundaria" titulo="Dono" icone="briefcase" onPress={() => demo('dono')} carregando={ocupado === 'dono'} />
            </View>
          </View>
        ) : null}
      </Tela>
    </KeyboardAvoidingView>
  );
}
