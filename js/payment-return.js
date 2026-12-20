(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const target=$('paymentResult'),badge=$('paymentBadge'),total=$('paymentTotal'),amount=$('paymentAmount'),help=$('paymentHelp'),error=$('paymentError'),button=$('refreshPayment');
  const id=new URLSearchParams(location.search).get('pedido');
  const states={
    creating:['Pedido em preparação','pending','Estamos preparando o seu pedido. Atualize a situação para consultar o andamento.'],
    pending:['Pagamento pendente','pending','Assim que o Mercado Pago confirmar o pagamento, a situação do pedido será atualizada. Use o botão abaixo para consultar.'],
    paid:['Pagamento confirmado','paid','Seu pagamento foi confirmado pelo Mercado Pago. Acompanhe o andamento do pedido com a loja.'],
    rejected:['Pagamento recusado','error','O pagamento não foi aprovado. Consulte sua conta ou fale com a loja antes de tentar novamente.'],
    cancelled:['Pagamento cancelado','error','O pagamento foi cancelado. Consulte a loja se precisar de ajuda.'],
    expired:['Pagamento expirado','error','O prazo do pagamento terminou. Consulte a loja para prosseguir.'],
    refunded:['Pagamento reembolsado','neutral','O Mercado Pago registrou o reembolso. Consulte os detalhes na sua conta de pagamento.'],
    charged_back:['Pagamento contestado','error','O pagamento está em contestação. Entre em contato com a loja.'],
    review:['Pagamento em revisão','pending','A situação ainda está em análise. Atualize a consulta mais tarde.'],
    not_started:['Pagamento não iniciado','neutral','Ainda não há confirmação de pagamento para este pedido.']
  };
  const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  let busy=false,loaded=false,poll=true;
  const finished=new Set(['paid','cancelled','expired','refunded','charged_back']);
  function show(label,tone,description){target.textContent=label;badge.dataset.tone=tone;help.textContent=description;}
  async function refresh(){
    if(busy)return;busy=true;button.disabled=true;button.querySelector('span').textContent='CONSULTANDO…';error.hidden=true;
    try{
      if(!id||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))){total.hidden=true;loaded=false;show('Pedido não identificado','neutral','Acesse sua conta ou volte à loja para localizar o pedido.');return;}
      const session=await window.BOLEIRO_AUTH.auth.getSession();
      if(!session.data.session){total.hidden=true;loaded=false;show('Entre na sua conta','neutral','Faça login para consultar a situação do seu pedido com segurança.');return;}
      const r=await fetch('/api/mercadopago/order?id='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+session.data.session.access_token},cache:'no-store'});
      const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível consultar o pedido.');
      show(...(states[d.payment_status]||['Aguardando confirmação','pending','Atualize a situação para consultar o andamento mais recente.']));
      if(Number.isSafeInteger(d.total_cents)&&d.total_cents>=0){amount.textContent=money.format(d.total_cents/100);total.hidden=false;}else{total.hidden=true;}
      if(d.id===id){
        const cleared=window.BOLEIRO_CART_PAYMENT?.settle(d,session.data.session.user.id);
        if(cleared)help.textContent='Seu pagamento foi confirmado pelo Mercado Pago e o carrinho foi esvaziado. Obrigado pela compra!';
        poll=!finished.has(d.payment_status);
      }
      loaded=true;
    }catch(e){
      if(!loaded)show('Consulta indisponível','neutral','Não foi possível verificar a situação do pagamento agora.');
      error.textContent=loaded?'Não foi possível atualizar. A situação exibida é a última consultada.':(e.message||'Tente novamente.');
      error.hidden=false;
    }finally{busy=false;button.disabled=false;button.querySelector('span').textContent='ATUALIZAR SITUAÇÃO';}
  }
  button.addEventListener('click',refresh);refresh();
  document.addEventListener('visibilitychange',()=>{if(poll&&document.visibilityState==='visible')refresh();});
  setInterval(()=>{if(poll&&document.visibilityState==='visible'&&id)refresh();},15000);
})();
