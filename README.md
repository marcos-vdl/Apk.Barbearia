# Agenda 2.0

Plataforma de agendamento para **barbearia, salão de beleza e estética**. Um só sistema atende vários estabelecimentos (modelo de assinatura): cada um tem a sua marca, a sua cor e o seu link (`/e/nome-do-lugar`).

Roda como **app Android, app iOS e site (PWA)** a partir do mesmo código (Expo + React Native).

## O que tem

**Cliente**
- Agendar conversando: o app pergunta o serviço, o profissional e mostra os horários livres. Também entende frases como *"corte amanhã depois das 18"* ou *"drenagem sexta de manhã"*. Sem IA paga: são regras simples.
- "O de sempre" com um toque (repete o último serviço com o mesmo profissional).
- Grade completa de horários para quem prefere ver tudo.
- Pagamento por Pix (valor cheio ou sinal), ou no local.
- Pacotes de sessões (ex.: 10 drenagens). Cada agendamento desconta uma sessão.
- Ficha / anamnese preenchida no app.
- Meus horários: remarcar ou cancelar até 2 horas antes.
- Lembrete no celular 1 dia e 1 hora antes.
- Tema claro, escuro ou igual ao do celular.

**Profissional (equipe)**
- A própria agenda do dia, com o próximo cliente e as observações sobre ele.
- Concluir, marcar falta, bloquear horário (almoço, folga).
- Ganhos do mês e comissão.

**Dono**
- Agenda de todos, com filtro por profissional.
- Clientes: busca, quem sumiu (mais de 40 dias), observações, ficha e WhatsApp.
- Resumo do mês: faturamento, comparação com o mesmo período do mês anterior, ocupação, faltas e desempenho de cada profissional.
- Ajustes: marca e cor, serviços (preço, duração, sinal), equipe (convite, comissão, o que cada um faz), horário de funcionamento, pacotes, perguntas da ficha, promoções e o link para divulgar.

O vocabulário muda pelo tipo: "Barbeiro" e "O de sempre" na barbearia, "Procedimento" e "Próxima sessão" na estética.

## Testar agora (modo demonstração)

Sem configurar nada, o app abre em **modo demonstração**, com três lugares de exemplo (Barbearia 2.0, Studio Bella e Clínica Lume) guardados no próprio aparelho.

```bash
npm install
npx expo start          # depois aperte w (navegador), a (Android) ou leia o QR com o Expo Go
```

Na tela de entrada há os botões **Cliente**, **Profissional** e **Dono**. No modo demo, o Pix se confirma sozinho em alguns segundos.

## Ligar ao banco de verdade (Supabase)

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **SQL Editor**, rode o arquivo `supabase/migrations/20261216000000_plataforma.sql`. Ele cria as tabelas, as regras de segurança (cada um só vê o que é seu) e a trava contra dois agendamentos no mesmo horário.
3. Copie `.env.exemplo` para `.env` e preencha `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API).
4. Login com Google/Apple (opcional): em **Authentication → Providers**, ative os provedores e adicione `agenda://entrar` e a URL do site em **Redirect URLs**.

Com o `.env` preenchido, o modo demo some e tudo passa a ser real.

### Pix (Mercado Pago)

Cada estabelecimento recebe no **próprio** Mercado Pago.

```bash
npx supabase functions deploy pix-criar
npx supabase functions deploy pix-webhook --no-verify-jwt
```

Depois, para cada estabelecimento, guarde o Access Token dele (só o servidor lê essa tabela):

```sql
insert into credenciais_pagamento (estabelecimento_id, mercadopago_token)
values ('ID-DO-ESTABELECIMENTO', 'APP_USR-...');
```

O webhook já vai junto em cada cobrança. Quando o Mercado Pago avisa que pagou, o horário passa de "reservado" para "confirmado". Se ninguém pagar em 15 minutos, o horário é liberado.

### Assinatura

Cada estabelecimento tem o campo `assinatura_ativa`. Com ele em `false`, a equipe vê a tela de assinatura e novos agendamentos são recusados. Os clientes continuam vendo os horários já marcados. Hoje você liga e desliga esse campo manualmente (ou por um webhook do seu meio de cobrança).

## Publicar

**Site / PWA** (instala na tela inicial do celular):

```bash
npm run build:web       # gera a pasta dist/
```

Suba a pasta `dist/` na Netlify (já tem o `_redirects`) ou em outro host estático. O link de cada lugar fica `https://seu-site/e/nome-do-lugar`.

**Android e iOS** (EAS):

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview      # APK para instalar direto
eas build -p android --profile production   # para a Play Store
eas build -p ios --profile production       # precisa da conta Apple Developer (US$ 99/ano)
```

O `app.json` mantém o pacote Android `com.marcos.vdl.BARBEARIA` e o projeto EAS antigo, para continuar sendo o mesmo app. Se quiser um app novo na loja, troque o `package` e o `slug`.

## Estrutura

```
app/                 telas (expo-router)
  (cliente)/         início, agendar (conversa), grade, pagamento, horários, pacotes, ficha
  (equipe)/          minha agenda, ganhos
  (dono)/            agenda, clientes, resumo, ajustes e telas de configuração
  e/[slug].tsx       link do estabelecimento
src/
  dados/             api.ts (contrato), demo.ts, supabase.ts, agenda, horários, conversa
  telas/             telas usadas por mais de um painel
  tema.tsx           cores claro/escuro e cor da marca
  vocabulario.ts     palavras de cada tipo de negócio
supabase/            banco (SQL) e funções do Pix
```

Para trocar o nome da plataforma, mude `APP_NOME` em `src/config.ts` e `name` no `app.json`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm start` | abre o Expo |
| `npm run web` | abre no navegador |
| `npm run build:web` | gera o site em `dist/` |
| `npm run typecheck` | confere os tipos |
| `npm run lint` | confere o código |
