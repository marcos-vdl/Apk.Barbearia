import { Feather } from '@expo/vector-icons';
import { useMemo, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FONTES, useTema, type Cores } from './tema';

// =============================================================
//  PEÇAS DE TELA: todas seguem o tema (claro/escuro) e a cor da marca
// =============================================================

export type NomeIcone = React.ComponentProps<typeof Feather>['name'];

export function useEstilos<T extends StyleSheet.NamedStyles<T>>(fn: (c: Cores) => T): T {
  const { cores } = useTema();
  return useMemo(() => StyleSheet.create(fn(cores)), [cores, fn]);
}

export function Icone({ nome, tamanho = 20, cor }: { nome: NomeIcone; tamanho?: number; cor?: string }) {
  const { cores } = useTema();
  return <Feather name={nome} size={tamanho} color={cor ?? cores.texto} />;
}

// Tela com fundo do tema, área segura e rolagem
export function Tela({ children, rolar = true, semMargem, rodape, largura = 720 }: {
  children: ReactNode; rolar?: boolean; semMargem?: boolean; rodape?: ReactNode; largura?: number;
}) {
  const { cores } = useTema();
  const miolo = (
    <View style={{ width: '100%', maxWidth: largura, alignSelf: 'center', paddingHorizontal: semMargem ? 0 : 20, paddingTop: 12, paddingBottom: 28, gap: 18 }}>
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: cores.fundo }}>
      {rolar ? <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">{miolo}</ScrollView> : <View style={{ flex: 1 }}>{miolo}</View>}
      {rodape ? <View style={{ borderTopWidth: 1, borderTopColor: cores.borda, backgroundColor: cores.barra, paddingHorizontal: 20, paddingVertical: 12 }}>
        <View style={{ width: '100%', maxWidth: largura, alignSelf: 'center' }}>{rodape}</View>
      </View> : null}
    </SafeAreaView>
  );
}

type PropsTexto = { children: ReactNode; style?: StyleProp<TextStyle>; cor?: string; numberOfLines?: number };

export function Titulo({ children, style, cor, grande }: PropsTexto & { grande?: boolean }) {
  const { cores } = useTema();
  return <Text accessibilityRole="header" style={[{ fontFamily: FONTES.titulo, fontSize: grande ? 34 : 28, lineHeight: grande ? 40 : 34, color: cor ?? cores.texto }, style]}>{children}</Text>;
}
export function Subtitulo({ children, style, cor }: PropsTexto) {
  const { cores } = useTema();
  return <Text accessibilityRole="header" style={[{ fontFamily: FONTES.titulo, fontSize: 20, lineHeight: 26, color: cor ?? cores.texto }, style]}>{children}</Text>;
}
export function Texto({ children, style, cor, suave, forte, pequeno, numberOfLines }: PropsTexto & { suave?: boolean; forte?: boolean; pequeno?: boolean }) {
  const { cores } = useTema();
  return (
    <Text numberOfLines={numberOfLines} style={[{
      fontFamily: forte ? FONTES.textoForte : FONTES.texto, fontSize: pequeno ? 13 : 15, lineHeight: pequeno ? 18 : 21,
      color: cor ?? (suave ? cores.textoSuave : cores.texto),
    }, style]}>{children}</Text>
  );
}
export function Rotulo({ children, cor }: { children: ReactNode; cor?: string }) {
  const { cores } = useTema();
  return <Text style={{ fontFamily: FONTES.textoForte, fontSize: 12, letterSpacing: 1.2, color: cor ?? cores.textoSuave }}>{(Array.isArray(children) ? children.join('') : String(children)).toUpperCase()}</Text>;
}
export function Numero({ children, cor, tamanho = 26 }: { children: ReactNode; cor?: string; tamanho?: number }) {
  const { cores } = useTema();
  return <Text style={{ fontFamily: FONTES.titulo, fontSize: tamanho, lineHeight: tamanho * 1.15, color: cor ?? cores.texto }}>{children}</Text>;
}

export function Botao({ titulo, onPress, variante = 'primaria', icone, carregando, desativado, pequeno, style }: {
  titulo: string; onPress?: () => void; variante?: 'primaria' | 'secundaria' | 'perigo' | 'fantasma';
  icone?: NomeIcone; carregando?: boolean; desativado?: boolean; pequeno?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { cores } = useTema();
  const v = {
    primaria: { bg: cores.primaria, fg: cores.sobrePrimaria, borda: cores.primaria },
    secundaria: { bg: cores.superficie, fg: cores.texto, borda: cores.borda },
    perigo: { bg: cores.superficie, fg: cores.perigo, borda: cores.perigoSuave },
    fantasma: { bg: 'transparent', fg: cores.primariaTexto, borda: 'transparent' },
  }[variante];
  const off = desativado || carregando;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!carregando }} disabled={off} onPress={onPress}
      style={({ pressed }) => [{
        minHeight: pequeno ? 44 : 52, paddingHorizontal: pequeno ? 14 : 20, borderRadius: 14, borderWidth: 1,
        backgroundColor: v.bg, borderColor: v.borda, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        opacity: off ? 0.55 : pressed ? 0.85 : 1,
      }, style]}
    >
      {carregando ? <ActivityIndicator color={v.fg} /> : icone ? <Feather name={icone} size={18} color={v.fg} /> : null}
      <Text style={{ fontFamily: variante === 'primaria' ? FONTES.titulo : FONTES.textoSemi, fontSize: variante === 'primaria' ? (pequeno ? 15 : 17) : 15, letterSpacing: variante === 'primaria' ? 1 : 0, color: v.fg }}>
        {variante === 'primaria' ? titulo.toUpperCase() : titulo}
      </Text>
    </Pressable>
  );
}

export function Card({ children, style, destaque, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; destaque?: boolean; onPress?: () => void }) {
  const { cores } = useTema();
  const base: ViewStyle = { backgroundColor: cores.superficie, borderRadius: 18, borderWidth: destaque ? 1.5 : 1, borderColor: destaque ? cores.primaria : cores.borda, padding: 16, gap: 10 };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.85 : 1 }, style]}>{children}</Pressable>;
}

export function Chip({ texto, ativo, onPress, icone }: { texto: string; ativo?: boolean; onPress?: () => void; icone?: NomeIcone }) {
  const { cores } = useTema();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: !!ativo }} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44, paddingHorizontal: 16, borderRadius: 99, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: ativo ? cores.primaria : cores.superficie, borderColor: ativo ? cores.primaria : cores.borda, opacity: pressed ? 0.85 : 1,
      })}
    >
      {icone ? <Feather name={icone} size={16} color={ativo ? cores.sobrePrimaria : cores.texto} /> : null}
      <Text style={{ fontFamily: FONTES.textoSemi, fontSize: 14, color: ativo ? cores.sobrePrimaria : cores.texto }}>{texto}</Text>
    </Pressable>
  );
}

export function Selo({ texto, tom = 'neutro' }: { texto: string; tom?: 'sucesso' | 'aviso' | 'perigo' | 'info' | 'neutro' | 'marca' }) {
  const { cores } = useTema();
  const t = {
    sucesso: [cores.sucesso, cores.sucessoSuave], aviso: [cores.primariaTexto, cores.primariaSuave], perigo: [cores.perigo, cores.perigoSuave],
    info: [cores.info, cores.infoSuave], neutro: [cores.textoSuave, cores.superficie2], marca: [cores.sobrePrimaria, cores.primaria],
  }[tom];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: t[1], borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ fontFamily: FONTES.textoForte, fontSize: 12, color: t[0] }}>{texto}</Text>
    </View>
  );
}

export function Campo({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const { cores } = useTema();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: FONTES.textoSemi, fontSize: 13, color: cores.textoSuave }}>{rotulo}</Text>
      <TextInput
        accessibilityLabel={rotulo} placeholderTextColor={cores.textoFraco} {...props}
        style={[{ minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie, color: cores.texto,
          paddingHorizontal: 16, fontFamily: FONTES.texto, fontSize: 16 }, props.multiline ? { minHeight: 96, paddingTop: 14, textAlignVertical: 'top' } : null, props.style]}
      />
    </View>
  );
}

export function Avatar({ nome, tamanho = 44, ativo }: { nome: string; tamanho?: number; ativo?: boolean }) {
  const { cores } = useTema();
  const ini = nome.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  return (
    <View style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: ativo ? cores.primaria : cores.superficie2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: FONTES.titulo, fontSize: tamanho * 0.38, color: ativo ? cores.sobrePrimaria : cores.texto }}>{ini}</Text>
    </View>
  );
}

export function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Texto suave>{rotulo}</Texto>
      <Texto forte={forte} style={{ flexShrink: 1, textAlign: 'right' }}>{valor}</Texto>
    </View>
  );
}

export function Kpi({ valor, rotulo, cor }: { valor: string; rotulo: string; cor?: string }) {
  const { cores } = useTema();
  return (
    <View style={{ flex: 1, minWidth: 96, backgroundColor: cores.superficie, borderWidth: 1, borderColor: cores.borda, borderRadius: 14, padding: 12, gap: 2 }}>
      <Numero cor={cor} tamanho={24}>{valor}</Numero>
      <Texto pequeno suave>{rotulo}</Texto>
    </View>
  );
}

export function Vazio({ icone = 'calendar', titulo, texto, acao }: { icone?: NomeIcone; titulo: string; texto?: string; acao?: ReactNode }) {
  const { cores } = useTema();
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 32 }}>
      <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: cores.primariaSuave, alignItems: 'center', justifyContent: 'center' }}>
        <Feather name={icone} size={28} color={cores.primariaTexto} />
      </View>
      <Subtitulo style={{ textAlign: 'center' }}>{titulo}</Subtitulo>
      {texto ? <Texto suave style={{ textAlign: 'center', maxWidth: 320 }}>{texto}</Texto> : null}
      {acao}
    </View>
  );
}

export function Carregando() {
  const { cores } = useTema();
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo, padding: 40 }}><ActivityIndicator color={cores.primaria} size="large" /></View>;
}

export function Aviso({ texto, tom = 'perigo' }: { texto: string; tom?: 'perigo' | 'sucesso' | 'info' }) {
  const { cores } = useTema();
  const [fg, bg] = tom === 'perigo' ? [cores.perigo, cores.perigoSuave] : tom === 'sucesso' ? [cores.sucesso, cores.sucessoSuave] : [cores.info, cores.infoSuave];
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: bg, borderRadius: 12, padding: 12, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
      <Feather name={tom === 'sucesso' ? 'check-circle' : tom === 'info' ? 'info' : 'alert-circle'} size={18} color={fg} />
      <Text style={{ flex: 1, fontFamily: FONTES.textoMedio, fontSize: 14, color: fg }}>{texto}</Text>
    </View>
  );
}

export function Grade({ children, colunas = 2, gap = 10 }: { children: ReactNode; colunas?: number; gap?: number }) {
  const itens = Array.isArray(children) ? children : [children];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {itens.map((c, i) => <View key={i} style={{ flexBasis: `${100 / colunas - 4}%`, flexGrow: 1 }}>{c}</View>)}
    </View>
  );
}

// Botão de ícone (voltar, notificações)
export function BotaoIcone({ icone, rotulo, onPress }: { icone: NomeIcone; rotulo: string; onPress?: () => void }) {
  const { cores } = useTema();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 14, borderWidth: 1, borderColor: cores.borda, backgroundColor: cores.superficie, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Feather name={icone} size={20} color={cores.texto} />
    </Pressable>
  );
}

// Cabeçalho das telas internas (voltar + título)
export function Cabecalho({ titulo, direita }: { titulo: string; direita?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <BotaoIconeVoltar />
      <View style={{ flex: 1 }}><Titulo>{titulo}</Titulo></View>
      {direita}
    </View>
  );
}
function BotaoIconeVoltar() {
  // import tardio para não criar dependência circular com expo-router nos testes
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { router } = require('expo-router');
  return <BotaoIcone icone="chevron-left" rotulo="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}

// Escolha Sim/Não em chips
export function SimNao({ valor, aoMudar, sim = 'Sim', nao = 'Não' }: { valor: boolean; aoMudar: (v: boolean) => void; sim?: string; nao?: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Chip texto={sim} ativo={valor} onPress={() => aoMudar(true)} />
      <Chip texto={nao} ativo={!valor} onPress={() => aoMudar(false)} />
    </View>
  );
}
