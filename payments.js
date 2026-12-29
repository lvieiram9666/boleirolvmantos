import {priceFor,extraFor,totalsFor} from './payment-pricing.js';
const ORIGIN='https://loja.boleirolvmantos.workers.dev';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const orderId=/^ORD[A-Z0-9]{8,80}$/i;
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new HttpError(status,message);};
const hasSecrets=e=>Boolean(e.MP_ACCESS_TOKEN&&e.MP_WEBHOOK_SECRET&&e.SUPABASE_SECRET_KEY&&e.SUPABASE_URL);
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const cents=v=>{if(!/^\d{1,10}(\.\d{1,2})?$/.test(String(v)))return null;return Math.round(Number(v)*100);};
const money=n=>(n/100).toFixed(2);
async function db(e,path,opts={}){
 const headers={apikey:e.SUPABASE_SECRET_KEY,'Content-Type':'application/json',...(opts.headers||{})};
 if(!e.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'))headers.Authorization='Bearer '+e.SUPABASE_SECRET_KEY;
 const r=await fetch(e.SUPABASE_URL+'/rest/v1/'+path,{...opts,headers,signal:AbortSignal.timeout(8000)});
 if(!r.ok){let code='';try{code=(await r.json()).message||'';}catch{}if(code==='coupon_cpf_used'){
   const err=new HttpError(409,'Este CPF já usou um cupom ou tem um pedido com desconto em andamento. Confira seus pedidos ou continue sem cupom.');
   err.reason=code;
   throw err;
 }
 if(code==='coupon_cpf_invalid')fail(400,'Confira o CPF para usar o cupom.');
 if(code==='coupon_not_found')fail(404,'Cupom não encontrado.');if(code==='coupon_invalid')fail(409,'Cupom inválido ou inativo.');if(code==='payout_unavailable')fail(409,'Comissão indisponível para registro de repasse.');if(code.includes('affiliate_coupons_pkey'))fail(409,'Este cupom já existe.');if(code==='order_not_found')fail(404,'Pedido não encontrado.');if(code==='order_action_unavailable')fail(409,'Ação indisponível para a situação atual do pedido. Atualize a lista.');if(['stock_unavailable','product_unavailable','price_changed','checkout_conflict','payments_disabled'].includes(code))fail(409,code==='stock_unavailable'?'Produto ou tamanho indisponível. Consulte a loja.':code==='price_changed'?'Preço alterado. Atualize o catálogo.':'Não foi possível continuar este pedido.');fail(502,'Banco de pedidos indisponível.');}
 return r.status===204?null:r.json();
}
async function auth(e,req){
 const token=req.headers.get('Authorization');if(!token||!/^Bearer [A-Za-z0-9._-]+$/.test(token))fail(401,'Entre na sua conta para pagar.');
 const r=await fetch(e.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:e.SUPABASE_PUBLISHABLE_KEY,Authorization:token},signal:AbortSignal.timeout(6000)});
 if(!r.ok)fail(401,'Sessão inválida. Entre novamente.');
 const u=await r.json();if(!uuid.test(u.id)||!u.email||!u.email_confirmed_at)fail(401,'Confirme seu e-mail antes de pagar.');return u;
}
async function mp(e,path,opts={}){
 const r=await fetch('https://api.mercadopago.com'+path,{...opts,headers:{Authorization:'Bearer '+e.MP_ACCESS_TOKEN,'Content-Type':'application/json',Accept:'application/json',...(opts.headers||{})},signal:AbortSignal.timeout(10000)});
 if(!r.ok)fail(502,'Mercado Pago indisponível ou configuração inválida. Tente novamente com o mesmo pedido.');
 return r.json();
}
async function enabled(e){if(!hasSecrets(e))return false;const rows=await db(e,'store_payment_settings?select=live_enabled&id=eq.true');return rows[0]?.live_enabled===true;}
async function readBody(req){if(!req.headers.get('Content-Type')?.includes('application/json'))fail(415,'Formato inválido.');const t=await req.text();if(t.length>32000)fail(413,'Pedido muito grande.');try{return JSON.parse(t);}catch{fail(400,'Pedido inválido.');}}
function field(v,max,min=0){if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)fail(400,'Confira os dados do pedido.');return v.trim();}
function cpfValid(v){if(!/^\d{11}$/.test(v)||/^([0-9])\1{10}$/.test(v))return false;for(const n of [9,10]){let sum=0;for(let i=0;i<n;i++)sum+=Number(v[i])*(n+1-i);if((sum*10%11)%10!==Number(v[n]))return false;}return true;}
function normalize(body){
 if(!body||!uuid.test(body.id)||!Array.isArray(body.items)||body.items.length<1||body.items.length>50||!Number.isSafeInteger(body.total)||body.total<1||body.total>10000000)fail(400,'Carrinho inválido.');
 const d=body.delivery||{},cpf=field(d.cpf,14,11).replace(/\D/g,''),cep=field(d.cep,9,8).replace(/\D/g,''),state=field(d.state,2,2).toUpperCase();
 if(!cpfValid(cpf)||!/^\d{8}$/.test(cep)||!['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'].includes(state))fail(400,'Confira CPF, CEP e UF.');
 const delivery={name:field(d.name,120,3),cpf,address:field(d.address,240,5),city:field(d.city,100,2),state,cep};
 let quantity=0;const items=body.items.map(i=>{
  if(!i||!(/^(album-\d+|manual-[0-9a-f-]{36})$/i.test(i.id))||!Number.isInteger(i.qty)||i.qty<1||i.qty>10)fail(400,'Produto ou quantidade inválidos.');
  quantity+=i.qty;const size=field(i.size,24,1),customName=field(i.customName||'',50),customNumber=field(i.customNumber||'',3),extraCustomization=field(i.extraCustomization||'',100);
  if(Boolean(customName)!==Boolean(customNumber)||customNumber&&!/^\d{1,3}$/.test(customNumber))fail(400,'Confira nome e número da personalização.');
  return {id:i.id,qty:i.qty,size,customName,customNumber,extraCustomization};
 });
 if(quantity>50)fail(400,'Limite de 50 unidades por pedido.');
 const coupon=body.coupon==null||body.coupon===''?'':couponCode(body.coupon);
 return {id:body.id,items,total:body.total,delivery,...(coupon?{coupon}:{})};
}
function couponCode(value){const code=field(value,32,3).toUpperCase();if(!/^[A-Z0-9_-]{3,32}$/.test(code))fail(400,'Cupom inválido.');return code;}
async function couponActive(e,code){return (await db(e,'affiliate_coupons?select=code,discount_percent&active=eq.true&archived_at=is.null&code=eq.'+encodeURIComponent(code)))[0];}
async function couponPreview(e,req,url){
 const code=couponCode(url.searchParams.get('code'));
 const coupon=await couponActive(e,code);
 if(!coupon)fail(404,'Cupom inválido ou inativo.');
 return json({code,discount_percent:coupon.discount_percent});
}
async function quote(e,b){
 const ids=[...new Set(b.items.map(i=>i.id))];const rows=await db(e,'products?select=id,name,price_cents,active,product_variants(size)&id=in.('+ids.join(',')+')');
 const map=new Map(rows.map(p=>[p.id,p]));const lines=b.items.map(i=>{
  const p=map.get(i.id);if(!p?.active)fail(409,'Produto indisponível.');
  const variants=p.product_variants||[];const variant=variants.find(v=>v.size===i.size);if(!variant&&!(variants.length===0&&i.size==='A confirmar'))fail(409,'Tamanho indisponível no catálogo. Atualize sua seleção.');
  const {name,base}=priceFor(p),extra=extraFor(i);return {product_id:p.id,product_name:name,source_name:p.name,source_price:p.price_cents,size:i.size,quantity:i.qty,unit_price_cents:base+extra,base,extra,customization:{customName:i.customName,customNumber:i.customNumber,extraCustomization:i.extraCustomization}};
 });const original=totalsFor(lines);
 const undiscounted=lines.reduce((sum,i)=>sum+(i.base+i.extra)*i.quantity,0);
 if(b.coupon&&original<undiscounted)fail(409,'Cupom não cumulativo com o desconto do combo.');
 const coupon=b.coupon?await couponActive(e,b.coupon):null;
 if(b.coupon&&!coupon)fail(409,'Cupom inválido ou inativo.');
 const total=original-(coupon?Math.round(original*coupon.discount_percent/100):0);
 if(total!==b.total)fail(409,'O preço mudou. Atualize o catálogo antes de pagar.');return {lines,original,total};
}
function validCheckout(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='www.mercadopago.com.br'&&u.pathname.startsWith('/checkout/');}catch{return false;}}
async function create(e,req){
 if(req.headers.get('Origin')!==ORIGIN)fail(403,'Origem inválida.');
 if(!await enabled(e))fail(503,'Pagamento online temporariamente indisponível.');
 const u=await auth(e,req),b=normalize(await readBody(req));
 const fingerprint=hex(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify({user:u.id,email:u.email,...b}))));
 const saved=(await db(e,'orders?select=id,user_id,checkout_fingerprint,total_cents,payment_status,mp_order_id,payment_checkout_url,created_at&id=eq.'+b.id))[0];
 if(saved&&(saved.user_id!==u.id||saved.checkout_fingerprint!==fingerprint))fail(409,'Este pedido já foi registrado com outros dados.');
 if(saved&&saved.payment_status!=='creating'&&saved.payment_status!=='pending')fail(409,'Pedido já processado. Consulte sua conta.');
 if(saved?.payment_checkout_url&&validCheckout(saved.payment_checkout_url))return json({id:b.id,checkout_url:saved.payment_checkout_url});
 if(saved&&Date.now()-Date.parse(saved.created_at)>3600000)fail(409,'Pedido em revisão. Fale com a loja antes de repetir o pagamento.');
 if(!saved){const {lines,original,total}=await quote(e,b);await db(e,b.coupon?'rpc/payment_create_affiliate_order':'rpc/payment_create_order',{method:'POST',body:JSON.stringify({p_id:b.id,p_user:u.id,p_total:total,p_fingerprint:fingerprint,p_delivery:b.delivery,p_items:lines,...(b.coupon?{p_code:b.coupon,p_original:original}:{})})});}
 // Use the stored order total, not a client-supplied amount. One aggregate item preserves the exact combo discount.
 const total=saved?.total_cents??b.total,amount=money(total);
 const ret=ORIGIN+'/pagamento.html?pedido='+b.id;
 const result=await mp(e,'/v1/orders',{method:'POST',headers:{'X-Idempotency-Key':b.id},body:JSON.stringify({type:'online',processing_mode:'manual',total_amount:amount,external_reference:b.id,payer:{email:u.email},items:[{title:'Boleiro LV Mantos - pedido '+b.id.slice(0,8),quantity:1,unit_price:amount}],config:{online:{success_url:ret,failure_url:ret,pending_url:ret,auto_return:'all'}}})});
 if(!orderId.test(result.id)||result.external_reference!==b.id||cents(result.total_amount)!==total||result.currency!=='BRL'||!validCheckout(result.checkout_url))fail(502,'Pagamento em revisão. Não repita com outro pedido.');
 await db(e,'orders?id=eq.'+b.id+'&payment_status=eq.creating',{method:'PATCH',body:JSON.stringify({mp_order_id:result.id,payment_checkout_url:result.checkout_url,payment_status:'pending'})});
 return json({id:b.id,checkout_url:result.checkout_url});
}
function statusOf(o){if(o.status==='processed'&&o.status_detail==='accredited')return 'paid';if(o.status==='processed'&&o.status_detail==='partially_refunded')return 'review';if(o.status==='canceled')return o.status_detail==='expired'?'expired':'cancelled';if(o.status==='expired')return 'expired';if(o.status==='failed')return 'rejected';if(o.status==='refunded')return 'refunded';if(o.status==='charged_back')return 'charged_back';if(['created','processing','action_required'].includes(o.status))return 'pending';return 'review';}
async function sync(e,mpId){
 if(!orderId.test(mpId))fail(400,'Order inválida.');
 const o=await mp(e,'/v1/orders/'+encodeURIComponent(mpId));
 if(!uuid.test(o.external_reference)||o.id.toLowerCase()!==mpId.toLowerCase())return false;
 const total=cents(o.total_amount),paid=cents(o.total_paid_amount),updated=Date.parse(o.last_updated_date);
 if(o.currency!=='BRL'||total===null||paid===null||!Number.isFinite(updated))fail(502,'Dados do pagamento incompletos.');
 return db(e,'rpc/payment_sync_order',{method:'POST',body:JSON.stringify({p_id:o.external_reference,p_mp_id:o.id,p_status:statusOf(o),p_total:total,p_paid:paid,p_currency:o.currency,p_updated:new Date(updated).toISOString()})});
}
async function webhook(e,req,url){
 if(!hasSecrets(e))fail(503,'Configuração indisponível.');
 const dataId=url.searchParams.get('data.id'),rid=req.headers.get('x-request-id'),sig=req.headers.get('x-signature')||'';
 const ts=sig.match(/(?:^|,)\s*ts=(\d+)(?:,|$)/)?.[1],v1=sig.match(/(?:^|,)\s*v1=([a-f0-9]{64})(?:,|$)/i)?.[1];
 if(!dataId||!rid||!ts||!v1)fail(401,'Assinatura ausente.');
 const key=await crypto.subtle.importKey('raw',enc.encode(e.MP_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const bytes=Uint8Array.from(v1.match(/../g),s=>parseInt(s,16));
 if(!await crypto.subtle.verify('HMAC',key,bytes,enc.encode('id:'+dataId.toLowerCase()+';request-id:'+rid+';ts:'+ts+';')))fail(401,'Assinatura inválida.');
 // Only authenticated notifications; fetch the authoritative order, never trust body status.
 if(!orderId.test(dataId))return json({ok:true});
 await sync(e,dataId);return json({ok:true});
}
async function adminOrderAction(e,req){
 if(req.headers.get('Origin')!==ORIGIN)fail(403,'Origem inválida.');
 const u=await auth(e,req);
 const membership=await db(e,'store_admins?select=user_id&user_id=eq.'+u.id);
 if(!membership.length)fail(403,'Acesso restrito.');
 const body=await readBody(req);
 if(!body||!uuid.test(body.id)||!['archive','restore','ship','deliver'].includes(body.action))fail(400,'Ação inválida.');
 const result=await db(e,'rpc/erp_manage_order',{method:'POST',body:JSON.stringify({p_id:body.id,p_action:body.action})});
 return json({ok:true,result});
}
async function affiliatesAdmin(e,req){
 const u=await auth(e,req);
 if(!(await db(e,'store_admins?select=user_id&user_id=eq.'+u.id)).length)fail(403,'Acesso restrito.');
 if(req.method==='GET'){
  const url=new URL(req.url),offset=Number(url.searchParams.get('offset')||0);
  if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)fail(400,'Página inválida.');
  const showArchived=url.searchParams.get('archived')==='1';
  const [coupons,commissions]=await Promise.all([
   db(e,'affiliate_coupons?select=code,influencer_name,pix_key,active,created_at,discount_percent,archived_at&order=code&limit=1000'+(showArchived?'':'&archived_at=is.null')),
   db(e,'affiliate_commissions?select=order_id,code,original_cents,discount_cents,commission_cents,delivered_at,paid_out_at,payout_reference,created_at,orders!inner(payment_status,status,total_cents)&commission_cents=gt.0&order=created_at.desc,order_id.desc&limit=51&offset='+offset)
  ]);
  return json({coupons,commissions:commissions.slice(0,50),has_more:commissions.length>50});
 }
 if(req.method!=='POST'||req.headers.get('Origin')!==ORIGIN)fail(403,'Origem inválida.');
 const b=await readBody(req);
 if(b.action==='create'){
  const code=couponCode(b.code),influencer_name=field(b.name,120,1),discount_percent=b.discount_percent??5;
   if(![5,10].includes(discount_percent))fail(400,'Tipo de cupom inválido.');
   const pix_key=discount_percent===10?'':field(b.pix_key||'',150);
  if((await db(e,'affiliate_coupons?select=code&code=eq.'+encodeURIComponent(code))).length)fail(409,'Este cupom já existe.');
  await db(e,'affiliate_coupons',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({code,influencer_name,pix_key,discount_percent})});
 }else if(b.action==='toggle'){
  const code=couponCode(b.code);if(typeof b.active!=='boolean')fail(400,'Ação inválida.');
  const updated=await db(e,'affiliate_coupons?archived_at=is.null&code=eq.'+encodeURIComponent(code),{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({active:b.active})});
  if(!updated?.length)fail(404,'Cupom excluído ou não encontrado.');
 }else if(b.action==='delete'){
  const result=await db(e,'rpc/affiliate_delete_coupon',{method:'POST',body:JSON.stringify({p_code:couponCode(b.code),p_admin:u.id})});
  return json({ok:true,result});
 }else if(b.action==='payout'){
  if(!uuid.test(b.id))fail(400,'Pedido inválido.');
  await db(e,'rpc/affiliate_record_payout',{method:'POST',body:JSON.stringify({p_id:b.id,p_admin:u.id,p_reference:field(b.reference,150,3)})});
 }else fail(400,'Ação inválida.');
 return json({ok:true});
}
async function diagnosis(e,req){
 const u=await auth(e,req);const membership=await db(e,'store_admins?select=user_id&user_id=eq.'+u.id);if(!membership.length)fail(403,'Acesso restrito.');
 let mpOk=false;try{const m=await mp(e,'/users/me');mpOk=Boolean(m.id);}catch{}
 let pix={checked:false,available:false,min_cents:null,max_cents:null,status:null};
 let cards={checked:false,credit:[],debit:[]};
 try{
   const methods=await mp(e,'/v1/payment_methods');
   if(Array.isArray(methods)){
     const method=methods.find(m=>m.id==='pix');
     const list=type=>methods.filter(m=>m.payment_type_id===type&&m.status==='active').map(m=>({id:m.id,name:m.name,min_cents:m.min_allowed_amount==null?null:cents(m.min_allowed_amount),max_cents:m.max_allowed_amount==null?null:cents(m.max_allowed_amount)}));
     cards={checked:true,credit:list('credit_card'),debit:list('debit_card')};
     pix={checked:true,available:Boolean(method&&method.status==='active'),min_cents:method?.min_allowed_amount==null?null:cents(method.min_allowed_amount),max_cents:method?.max_allowed_amount==null?null:cents(method.max_allowed_amount),status:method?.status||null};
   }
 }catch{}
 let latest=null;
 try{
   const rows=await db(e,'orders?select=total_cents,payment_status,mp_order_id&payment_provider=eq.mercadopago&mp_order_id=not.is.null&order=created_at.desc&limit=1');
   if(rows[0]){
     latest={total_cents:rows[0].total_cents,local_status:rows[0].payment_status};
     const order=await mp(e,'/v1/orders/'+encodeURIComponent(rows[0].mp_order_id));
     latest.provider_status=order.status;latest.provider_detail=order.status_detail;
     latest.pix_generated=Boolean((order.transactions?.payments||[]).some(p=>p.payment_method?.id==='pix'&&(p.payment_method?.qr_code||p.payment_method?.qr_code_base64||p.payment_method?.ticket_url)));
     latest.payment_methods=(order.transactions?.payments||[]).map(p=>({id:p.payment_method?.id||null,status:p.status||null,detail:p.status_detail||null}));
   }
 }catch{}
 return json({secrets:hasSecrets(e),database:true,mercado_pago:mpOk,live:await enabled(e),pix,cards,latest});
}
export async function paymentRoute(req,e){
 const url=new URL(req.url),path=url.pathname;
 try{
  if(path==='/api/mercadopago/coupon'&&req.method==='GET')return await couponPreview(e,req,url);
  if(path==='/api/mercadopago/admin/affiliates'&&['GET','POST'].includes(req.method))return await affiliatesAdmin(e,req);
  if(path==='/api/mercadopago/admin/supplier-dispatches'&&req.method==='GET'){
   const u=await auth(e,req);if(!(await db(e,'store_admins?select=user_id&user_id=eq.'+u.id)).length)fail(403,'Acesso restrito.');
   const rows=await db(e,'supplier_whatsapp_dispatches?select=order_id,state,created_at,finished_at,error_code&order=created_at.desc&limit=100');
   return json({enabled:e.WA_SUPPLIER_ENABLED==='true',rows});
  }
  if(path==='/api/mercadopago/status'&&req.method==='GET')return json({enabled:await enabled(e)});
  if(path==='/api/mercadopago/admin/order-action'&&req.method==='POST')return await adminOrderAction(e,req);
  if(path==='/api/mercadopago/diagnostics'&&req.method==='GET')return await diagnosis(e,req);
  if(path==='/api/mercadopago/checkout'&&req.method==='POST')return await create(e,req);
  if(path==='/api/mercadopago/webhook'&&req.method==='POST')return await webhook(e,req,url);
  if(path==='/api/mercadopago/order'&&req.method==='GET'){
   const u=await auth(e,req),id=url.searchParams.get('id');if(!uuid.test(id))fail(400,'Pedido inválido.');
   let o=(await db(e,'orders?select=id,status,total_cents,payment_status,mp_order_id&id=eq.'+id+'&user_id=eq.'+u.id))[0];if(!o)fail(404,'Pedido não encontrado.');
   if(o.mp_order_id&&hasSecrets(e))try{await sync(e,o.mp_order_id);o=(await db(e,'orders?select=id,status,total_cents,payment_status&id=eq.'+id+'&user_id=eq.'+u.id))[0];}catch{}
   return json({id:o.id,status:o.status,total_cents:o.total_cents,payment_status:o.payment_status});
  }
  return json({error:'Rota ou método não permitido.'},405);
 }catch(err){return json({...(err instanceof HttpError&&err.reason?{reason:err.reason}:{}),error:err instanceof HttpError?err.message:'Não foi possível concluir a operação.'},err instanceof HttpError?err.status:502);}
}
