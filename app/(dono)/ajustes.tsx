import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useEstabelecimento } from '@/src/sessao';
import { useTema } from '@/src/tema';
import { NOMES_TIPO } from '@/src/vocabulario';
import { Botao, Card, Icone, Rotulo, Tela, Texto, Titulo, type NomeIcone } from '@/src/ui';

// Central de ajustes do dono.
export default function Ajustes() {
  const { cores } = useTema();
  const { est, vocab } = useEstabelecimento();
  const [copiado, setCopiado] = useState(false);
  const link = `${Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://SEU-SITE'}/e/${est.slug}`;

  const itens: [Href, NomeIcone, string, string][] = [
    ['/(dono)/marca', 'droplet', 'Marca e dados', `Nome, cor, ${NOMES_TIPO[est.tipo].toLowerCase()}, endereço, chave Pix e sinal`],
    ['/(dono)/servicos', 'list', vocab.servicos, 'Preço, duração e quais exigem sinal'],
    ['/(dono)/equipe', 'users', vocab.profissionais, 'Convidar, comissão e o que cada um faz'],
    ['/(dono)/expediente', 'clock', 'Horário de funcionamento', 'Dias, horas e pausa do almoço'],
    ['/(dono)/pacotes', 'package', 'Pacotes de sessões', 'Ex: 10 sessões de drenagem'],
    ['/(dono)/ficha-modelo', 'clipboard', 'Ficha / anamnese', 'Perguntas que o cliente responde'],
    ['/(dono)/promocoes', 'tag', 'Promoções', 'Aparecem no início do app do cliente'],
    ['/(dono)/perfil', 'user', 'Minha conta e aparência', 'Tema claro ou escuro, trocar de estabelecimento'],
  ];

  return (
    <Tela>
      <Titulo>Ajustes</Titulo>
      <Card destaque>
        <Rotulo cor={cores.primariaTexto}>Link para os clientes</Rotulo>
        <Texto forte>{link}</Texto>
        <Texto pequeno suave>Coloque na bio do Instagram e mande no WhatsApp. Quem abre já cai na sua agenda.</Texto>
        <Botao pequeno titulo={copiado ? 'Link copiado' : 'Copiar link'} icone={copiado ? 'check' : 'copy'} onPress={async () => { await Clipboard.setStringAsync(link); setCopiado(true); setTimeout(() => setCopiado(false), 2500); }} />
      </Card>
      {itens.map(([rota, icone, titulo, sub]) => (
        <Card key={titulo} onPress={() => router.push(rota)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: cores.primariaSuave, alignItems: 'center', justifyContent: 'center' }}>
              <Icone nome={icone} cor={cores.primariaTexto} />
            </View>
            <View style={{ flex: 1 }}>
              <Texto forte>{titulo}</Texto>
              <Texto pequeno suave>{sub}</Texto>
            </View>
            <Icone nome="chevron-right" cor={cores.textoSuave} />
          </View>
        </Card>
      ))}
    </Tela>
  );
}
