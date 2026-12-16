// O Mercado Pago chama esta função quando o status de um Pix muda.
// Por segurança, ela não confia no corpo do aviso: consulta o pagamento
// direto no Mercado Pago com o token do estabelecimento.
// Deploy: supabase functions deploy pix-webhook --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url);
    const estId = url.searchParams.get('est');
    const corpo = await req.json().catch(() => ({}));
    const pagamentoMp = corpo?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id');
    if (!estId || !pagamentoMp) return new Response('ignorado', { status: 200 });

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: cred } = await admin.from('credenciais_pagamento').select('mercadopago_token').eq('estabelecimento_id', estId).single();
    if (!cred) return new Response('sem credencial', { status: 200 });

    const mp = await fetch(`https://api.mercadopago.com/v1/payments/${pagamentoMp}`, {
      headers: { Authorization: `Bearer ${cred.mercadopago_token}` },
    }).then(r => r.json());

    const { data: pag } = await admin.from('pagamentos').select('*').eq('id', mp.external_reference).eq('estabelecimento_id', estId).single();
    if (!pag || pag.status === 'pago') return new Response('ok', { status: 200 });

    if (mp.status === 'approved') {
      await admin.from('pagamentos').update({ status: 'pago', pago_em: new Date().toISOString() }).eq('id', pag.id);
      if (pag.agendamento_id) {
        await admin.from('agendamentos').update({ status: 'confirmado', valor_pago: pag.valor }).eq('id', pag.agendamento_id).eq('status', 'reservado');
      }
      if (pag.pacote_cliente_id) {
        await admin.from('pacotes_cliente').update({ pago: true }).eq('id', pag.pacote_cliente_id);
      }
    } else if (['cancelled', 'rejected', 'expired'].includes(mp.status)) {
      await admin.from('pagamentos').update({ status: mp.status === 'rejected' ? 'recusado' : 'expirado' }).eq('id', pag.id);
      if (pag.agendamento_id) {
        await admin.from('agendamentos').update({ status: 'cancelado' }).eq('id', pag.agendamento_id).eq('status', 'reservado');
      }
    }
    return new Response('ok', { status: 200 });
  } catch (e) {
    return new Response(String(e), { status: 200 });   // 200 para o Mercado Pago não ficar repetindo
  }
});
