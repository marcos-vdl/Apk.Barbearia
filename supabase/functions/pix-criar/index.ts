// Gera a cobrança Pix (Mercado Pago) de um agendamento ou de um pacote.
// O valor é calculado aqui no servidor: o app não consegue mudar o preço.
// Deploy: supabase functions deploy pix-criar
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const usuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: { user } } = await usuario.auth.getUser();
    if (!user) return resposta({ erro: 'Entre na sua conta.' }, 401);

    const { agendamento_id, pacote_cliente_id } = await req.json();
    let estId: string, valor: number, descricao: string;

    if (agendamento_id) {
      const { data: a } = await admin.from('agendamentos')
        .select('id, cliente_id, estabelecimento_id, preco, pagamento, status, servicos(nome), estabelecimentos(sinal_percentual, nome)')
        .eq('id', agendamento_id).single();
      if (!a || a.cliente_id !== user.id) return resposta({ erro: 'Agendamento não encontrado.' }, 404);
      if (a.status !== 'reservado') return resposta({ erro: 'Este horário não está aguardando pagamento.' }, 400);
      estId = a.estabelecimento_id;
      // deno-lint-ignore no-explicit-any
      const est = a.estabelecimentos as any, sv = a.servicos as any;
      valor = a.pagamento === 'sinal' ? Math.round(Number(a.preco) * est.sinal_percentual) / 100 : Number(a.preco);
      descricao = `${sv.nome} - ${est.nome}`;
    } else if (pacote_cliente_id) {
      const { data: pc } = await admin.from('pacotes_cliente')
        .select('id, cliente_id, pacotes(nome, preco, estabelecimento_id)').eq('id', pacote_cliente_id).single();
      if (!pc || pc.cliente_id !== user.id) return resposta({ erro: 'Pacote não encontrado.' }, 404);
      // deno-lint-ignore no-explicit-any
      const p = pc.pacotes as any;
      estId = p.estabelecimento_id; valor = Number(p.preco); descricao = p.nome;
    } else {
      return resposta({ erro: 'Informe o agendamento ou o pacote.' }, 400);
    }

    const { data: cred } = await admin.from('credenciais_pagamento').select('mercadopago_token').eq('estabelecimento_id', estId).single();
    if (!cred) return resposta({ erro: 'Este estabelecimento ainda não configurou o Pix. Pague no local.' }, 400);

    const { data: pag } = await admin.from('pagamentos').insert({
      estabelecimento_id: estId, agendamento_id: agendamento_id ?? null, pacote_cliente_id: pacote_cliente_id ?? null, valor,
    }).select('id').single();

    const expira = new Date(Date.now() + 15 * 60000);
    const mp = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cred.mercadopago_token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': pag!.id,
      },
      body: JSON.stringify({
        transaction_amount: valor,
        description: descricao,
        payment_method_id: 'pix',
        payer: { email: user.email },
        external_reference: pag!.id,
        date_of_expiration: expira.toISOString().replace('Z', '-00:00'),
        notification_url: `${url}/functions/v1/pix-webhook?est=${estId}`,
      }),
    }).then(r => r.json());

    const dados = mp?.point_of_interaction?.transaction_data;
    if (!dados?.qr_code) return resposta({ erro: 'Não foi possível gerar o Pix agora. Tente de novo.' }, 502);

    await admin.from('pagamentos').update({
      provedor_id: String(mp.id), copia_e_cola: dados.qr_code, qr_base64: dados.qr_code_base64, expira_em: expira.toISOString(),
    }).eq('id', pag!.id);

    return resposta({ valor, copia_e_cola: dados.qr_code, qr_base64: dados.qr_code_base64, expira_em: expira.toISOString() });
  } catch (e) {
    return resposta({ erro: String(e) }, 500);
  }
});
