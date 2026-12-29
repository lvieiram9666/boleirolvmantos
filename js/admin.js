(function(){
'use strict';
const $=s=>document.querySelector(s), money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
const message=s=>{$('#status').textContent=s;};
if(!window.supabase){message('Serviço de autenticação indisponível.');return;}
const client=window.supabase.createClient("https://gmmnfmaoyidnwxeknwvl.supabase.co","sb_publishable_yVpBVqRzdKe4sepZ_2KqLA_vhzftTMb",{auth:{storageKey:'boleiro-erp-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
let rows=[],clubs=[],cats=[],orders=[],page=0,editing=null,allowed=false,request=0,showArchived=false;
const fields=window.BOLEIRO_CATALOG_FIELDS+',archived_at',readAll=window.BOLEIRO_READ_ALL,map=window.BOLEIRO_CATALOG_MAP;
const states={pending:'Pendente',confirmed:'Confirmado',shipped:'Enviado',delivered:'Entregue',cancelled:'Cancelado'};
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function cell(row,value){const td=el('td',value);row.append(td);return td;}
function gate(on){allowed=on;if(!on){$('#supplierRows').replaceChildren();$('#supplierStatus').textContent='';}if(!on){$('#affiliateCoupons').replaceChildren();$('#affiliateCommissions').replaceChildren();$('#affiliatePix').value='';$('#affiliateName').value='';$('#affiliateCode').value='';}$('#login').hidden=on;$('#erp').hidden=!on;if(!on){rows=[];orders=[];$('#productRows').replaceChildren();$('#orderRows').replaceChildren();$('#metrics').replaceChildren();['#financeMetrics','#salesChart','#paymentChart','#clubChart','#fulfillmentChart','#recentRows','#financeChart'].forEach(id=>$(id).replaceChildren());if($('#editor').open)$('#editor').close();}}
async function verify(){
 const t=++request;
 const {data,error}=await client.auth.getUser();
 if(t!==request)return false;
 if(error||!data.user){gate(false);return false;}
 const membership=await client.from('store_admins').select('user_id').eq('user_id',data.user.id).maybeSingle();
 if(t!==request)return false;
 if(membership.error||!membership.data){gate(false);message('Conta sem autorização administrativa.');await client.auth.signOut();return false;}
 gate(true);message('');await load();return true;
}
$('#loginForm').addEventListener('submit',async e=>{
 e.preventDefault();const submit=e.submitter;submit.disabled=true;message('Verificando acesso…');
 try{
  const username=$('#loginUser').value.trim();
  if(username!=='100196')throw Error('Usuário ou senha inválidos.');
  const {error}=await client.auth.signInWithPassword({email:"100196@admin.boleirolvmantos.invalid",password:$('#loginPassword').value});
  if(error)throw Error('Usuário ou senha inválidos.');
  await verify();
 }catch(e){gate(false);message(e.message||'Não foi possível entrar.');}
 finally{$('#loginPassword').value='';submit.disabled=false;}
});
$('#paymentDiagnostics')?.addEventListener('click',async()=>{const target=$('#paymentDiagnosticResult');target.textContent='Verificando…';try{const s=await client.auth.getSession();const response=await fetch('/api/mercadopago/diagnostics',{headers:{Authorization:'Bearer '+s.data.session.access_token}});const d=await response.json();if(!response.ok)throw Error(d.error);target.textContent='Segredos: '+(d.secrets?'presentes':'incompletos')+' | Banco: '+(d.database?'OK':'falha')+' | Mercado Pago: '+(d.mercado_pago?'credencial aceita':'não validada')+' | Cobranças: '+(d.live?'ativas':'bloqueadas para testes')+(d.pix?.checked?' | Pix: '+(d.pix.available?'ativo':'não disponível')+(d.pix.min_cents!==null?' | Mínimo Pix: '+money(d.pix.min_cents):''):' | Pix: não foi possível consultar')+(d.cards?.checked?' | Crédito: '+(d.cards.credit.map(x=>x.name+(x.min_cents!==null?' (mín. '+money(x.min_cents)+')':'')).join(', ')||'não listado')+' | Débito: '+(d.cards.debit.map(x=>x.name+(x.min_cents!==null?' (mín. '+money(x.min_cents)+')':'')).join(', ')||'não listado'):' | Cartões: não foi possível consultar')+(d.latest?' | Último pedido: '+money(d.latest.total_cents)+' — '+(d.latest.provider_status||d.latest.local_status)+(d.latest.provider_detail?' / '+d.latest.provider_detail:'')+(d.latest.pix_generated?' | Código Pix gerado':'')+(d.latest.payment_methods?.length?' | Transações: '+d.latest.payment_methods.map(x=>[x.id,x.status,x.detail].filter(Boolean).join('/')).join(', '):''):'');}catch{target.textContent='Não foi possível verificar a integração.';}});
$('#logout').onclick=async()=>{request++;gate(false);await client.auth.signOut();message('Sessão encerrada.');};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||!session){request++;gate(false);}});
function tab(id){if(!allowed)return;if(id==='supplier')loadSupplier();if(id==='affiliates')loadAffiliates();document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==id);document.querySelectorAll('.erp-sidebar [data-tab]').forEach(b=>{if(b.dataset.tab===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
let affiliateOffset=0,affiliateGeneration=0,affiliateBusy=false;
async function affiliateApi(payload){
 const s=await client.auth.getSession(),token=s.data.session?.access_token;
 if(!token||!allowed)throw Error('Sessão expirada.');
 const r=await fetch('/api/mercadopago/admin/affiliates'+(payload?'':'?offset='+affiliateOffset+($('#showArchivedCoupons').checked?'&archived=1':'')),{method:payload?'POST':'GET',headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),cache:'no-store'});
 const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao consultar afiliados.');return d;
}
async function affiliateAction(payload){
 if(affiliateBusy)return;
 affiliateBusy=true;const generation=request;$('#affiliateAdminStatus').textContent='Salvando…';
 try{const response=await affiliateApi(payload);if(allowed&&generation===request){await loadAffiliates();if(payload.action==='delete'&&allowed&&generation===request)$('#affiliateAdminStatus').textContent=response.result==='archived'?'Cupom excluído da loja. Histórico de pedidos preservado.':'Cupom apagado definitivamente.';return true;}}
 catch(e){if(allowed&&generation===request)$('#affiliateAdminStatus').textContent=e.message;}
 finally{affiliateBusy=false;}
 return false;
}
async function loadAffiliates(){
 if(!allowed)return;const seq=++affiliateGeneration,generation=request;
 const status=$('#affiliateAdminStatus');status.textContent='Carregando…';
 try{
  const d=await affiliateApi();if(!allowed||generation!==request||seq!==affiliateGeneration)return;
  const coupons=$('#affiliateCoupons'),commissions=$('#affiliateCommissions');coupons.replaceChildren();commissions.replaceChildren();
  for(const c of d.coupons){const row=el('tr');cell(row,c.code);cell(row,c.influencer_name);cell(row,c.discount_percent===10?'10% — sem comissão':'5% — comissão de 5%');cell(row,c.discount_percent===10?'Não se aplica':c.pix_key||'Não cadastrada');cell(row,c.archived_at?'Excluído':c.active?'Ativo':'Inativo');const td=cell(row,'');if(c.archived_at){td.textContent='Histórico preservado';}else{const b=el('button',c.active?'Desativar':'Ativar');b.type='button';b.onclick=()=>affiliateAction({action:'toggle',code:c.code,active:!c.active});const del=el('button','Excluir');del.type='button';del.className='order-delete';del.onclick=()=>{if(confirm('Excluir o cupom '+c.code+'? Sem uso, será apagado definitivamente. Se houver pedidos associados, será arquivado para preservar o histórico.'))affiliateAction({action:'delete',code:c.code});};td.append(b,del);}coupons.append(row);}
  for(const c of d.commissions){
   const o=c.orders||{},paid=o.payment_status==='paid',eligible=paid&&o.status==='delivered'&&c.delivered_at&&Date.now()-Date.parse(c.delivered_at)>=7*86400000;
   const row=el('tr');cell(row,c.order_id.slice(0,8));cell(row,c.code);cell(row,money(o.total_cents));cell(row,money(c.commission_cents));
   cell(row,c.paid_out_at?(paid?'Repassada':'Repassada — revisar estorno'):eligible?'Disponível para repasse':paid?'Aguardando entrega/prazo':['refunded','charged_back','cancelled','expired','rejected'].includes(o.payment_status)?'Cancelada':'Aguardando pagamento/revisão');
   const td=cell(row,c.paid_out_at?new Date(c.paid_out_at).toLocaleDateString('pt-BR')+' · '+c.payout_reference:'');
   if(eligible&&!c.paid_out_at){const b=el('button','Registrar Pix realizado');b.type='button';b.onclick=()=>{const ref=prompt('Após transferir '+money(c.commission_cents)+' ao influenciador, informe a referência do comprovante Pix:');if(ref&&confirm('Confirma que o Pix já foi realizado? Esta ação apenas registra o repasse.'))affiliateAction({action:'payout',id:c.order_id,reference:ref});};td.append(b);}
   commissions.append(row);
  }
  $('#affiliatePrev').disabled=affiliateOffset===0;$('#affiliateNext').disabled=!d.has_more;
  status.textContent=d.coupons.length?'Dados atualizados.':'Nenhum cupom cadastrado.';
 }catch(e){if(allowed&&generation===request&&seq===affiliateGeneration)status.textContent=e.message;}
}
$('#affiliateForm').addEventListener('submit',async e=>{e.preventDefault();if(await affiliateAction({action:'create',code:$('#affiliateCode').value,name:$('#affiliateName').value,pix_key:$('#affiliatePix').value,discount_percent:Number($('#affiliateDiscountType').value)})){e.target.reset();$('#affiliateDiscountType').dispatchEvent(new Event('change'));}});
$('#affiliateDiscountType').addEventListener('change',()=>{const general=$('#affiliateDiscountType').value==='10';$('#affiliatePix').disabled=general;if(general)$('#affiliatePix').value='';});
$('#refreshAffiliates').onclick=()=>loadAffiliates();
$('#showArchivedCoupons').onchange=()=>loadAffiliates();
$('#affiliatePrev').onclick=()=>{affiliateOffset=Math.max(0,affiliateOffset-50);loadAffiliates();};
$('#affiliateNext').onclick=()=>{affiliateOffset+=50;loadAffiliates();};
async function loadSupplier(){
 if(!allowed)return;const generation=request,status=$('#supplierStatus');status.textContent='Consultando…';
 try{
  const s=await client.auth.getSession();if(!s.data.session)throw Error('Sessão expirada.');
  const r=await fetch('/api/mercadopago/admin/supplier-dispatches',{headers:{Authorization:'Bearer '+s.data.session.access_token},cache:'no-store'});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Falha ao consultar envios.');
  if(!allowed||generation!==request)return;
  status.textContent=d.enabled?'Automação configurada como ativa.':'Automação desativada: aguardando configuração do WhatsApp Business.';
  const body=$('#supplierRows');body.replaceChildren();
  for(const x of d.rows){const row=el('tr');cell(row,x.order_id.slice(0,8));cell(row,new Date(x.created_at).toLocaleString('pt-BR'));cell(row,x.state==='accepted'?'Aceito pela Meta':x.state==='review'?'Revisar manualmente':'Em envio / conferir se persistir');cell(row,x.error_code||'—');body.append(row);}
 }catch(e){if(allowed&&generation===request)status.textContent=e.message;}
}
$('#refreshSupplier').onclick=()=>loadSupplier();
async function load(){
 if(!allowed)return;
 try{
 const generation=request;
 const data=await Promise.all([
 readAll(()=>client.from('products').select(fields).order('sort_order').order('id')),
 readAll(()=>client.from('clubs').select('id,name').order('name')),
 readAll(()=>client.from('categories').select('id,name').order('name')),
 readAll(()=>client.from('orders').select('id,status,total_cents,created_at,payment_status,payment_provider,delivery_data,mp_order_id,archived_at').order('created_at',{ascending:false}).order('id'))]);
 if(!allowed||generation!==request)return;
 [rows,clubs,cats,orders]=data;render();$('#updatedAt').textContent='Dados atualizados em '+new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});message('');
 }catch{message('Não foi possível carregar os dados do ERP.');}
}
const paymentGroups=[
 {label:'Pagos',ids:['paid'],color:'#16834a'},
 {label:'Pendentes',ids:['pending','creating','not_started'],color:'#d48a16'},
 {label:'Em análise',ids:['review'],color:'#6577a0'},
 {label:'Cancelados ou recusados',ids:['cancelled','expired','rejected'],color:'#c92339'},
 {label:'Reembolsados ou contestados',ids:['refunded','charged_back'],color:'#81818a'}
];
const dateKey=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const sum=items=>items.reduce((n,o)=>n+(Number(o.total_cents)||0),0);
const grouped=items=>paymentGroups.map(g=>({...g,orders:items.filter(o=>g.ids.includes(o.payment_status))}));
function metricCards(id,values){
 const holder=$(id);holder.replaceChildren();
 for(const [label,value,note,tone] of values){const d=el('div');d.className='metric-card '+(tone||'');d.append(el('small',label),el('strong',String(value)),el('span',note));holder.append(d);}
}
function bars(id,items,formatter=String){
 const holder=$(id);holder.replaceChildren();const max=Math.max(1,...items.map(x=>x.value));
 if(!items.length){holder.append(el('p','Ainda não há dados para exibir.'));return;}
 for(const item of items){
  const row=el('div');row.className='bar-row';const label=el('div');label.className='bar-label';label.append(el('span',item.label),el('strong',formatter(item.value)));
  const track=el('div');track.className='bar-track';const fill=el('div');fill.className='bar-fill';fill.style.width=(item.value/max*100)+'%';if(item.color)fill.style.backgroundColor=item.color;track.append(fill);track.setAttribute('aria-hidden','true');row.append(label,track);holder.append(row);
 }
}
function salesGraph(days,paid){
 const holder=$('#salesChart');holder.replaceChildren();const today=dateKey(new Date()),base=new Date(today+'T12:00:00Z');const entries=[];
 for(let k=days-1;k>=0;k--){const d=new Date(base);d.setUTCDate(d.getUTCDate()-k);const key=d.toISOString().slice(0,10);entries.push({key,value:sum(paid.filter(o=>dateKey(new Date(o.created_at))===key))});}
 const max=Math.max(1,...entries.map(x=>x.value));const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 230');svg.setAttribute('role','img');svg.setAttribute('aria-label','Vendas pagas por dia. Total '+money(sum(paid)));
 const node=(tag,attrs,t)=>{const n=document.createElementNS(ns,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));if(t!==undefined)n.textContent=t;svg.append(n);return n;};
 const left=72,right=625,top=12,bottom=186,width=right-left,height=bottom-top;
 for(let k=0;k<=4;k++){const y=bottom-height*k/4;node('line',{x1:left,y1:y,x2:right,y2:y,stroke:'#e5e5eb','stroke-dasharray':'3 4'});node('text',{x:left-8,y:y+4,'text-anchor':'end',fill:'#555560','font-size':11},money(Math.round(max*k/4)));}
 const step=width/entries.length;
 entries.forEach((v,i)=>{if(v.value>0){const barH=height*v.value/max;const bar=node('rect',{x:left+step*i+step*.15,y:bottom-barH,width:Math.max(1,step*.7),height:barH,rx:Math.min(3,step*.18),fill:'#cf1931'});const title=document.createElementNS(ns,'title');title.textContent=v.key.split('-').reverse().join('/')+' · '+money(v.value);bar.append(title);}});
 const marks=[0,Math.floor((entries.length-1)/2),entries.length-1];marks.forEach(i=>{const key=entries[i].key;node('text',{x:left+step*(i+.5),y:207,'text-anchor':i===0?'start':i===entries.length-1?'end':'middle',fill:'#555560','font-size':12},key.slice(8)+'/'+key.slice(5,7));});
 holder.append(svg);$('#salesChartCaption').textContent=paid.length?paid.length+' pedido(s) pago(s) no período.':'Nenhuma venda paga neste período.';
}
function renderDashboard(){
 const days=Number($('#period').value)||30,today=new Date(dateKey(new Date())+'T12:00:00Z');today.setUTCDate(today.getUTCDate()-days+1);const first=today.toISOString().slice(0,10);
 const period=orders.filter(o=>dateKey(new Date(o.created_at))>=first&&dateKey(new Date(o.created_at))<=dateKey(new Date()));
 const paid=period.filter(o=>o.payment_status==='paid'),activeOrders=orders.filter(o=>!o.archived_at),pending=activeOrders.filter(o=>['pending','creating','not_started'].includes(o.payment_status)),activeProducts=rows.filter(p=>p.active&&!p.archived_at),total=sum(paid);
 metricCards('#metrics',[
 ['Vendas pagas',money(total),'Valor bruto no período','primary'],
 ['Pedidos pagos',paid.length,'No período'],
 ['Ticket médio',money(paid.length?Math.round(total/paid.length):0),'Por pedido pago'],
 ['Pedidos pendentes',pending.length,'Aguardando pagamento · geral'],
 ['Produtos ativos',activeProducts.length,'Visíveis no catálogo'],
 ['Clubes no catálogo',new Set(activeProducts.map(p=>p.club_id)).size,'Com produtos ativos']
 ]);
 $('#salesTotal').textContent=money(total);salesGraph(days,paid);
 const groups=grouped(period),holder=$('#paymentChart');holder.replaceChildren();const ring=el('div');ring.className='donut';let stop=0;
 const segments=groups.filter(g=>g.orders.length).map(g=>{const start=stop;stop+=g.orders.length/Math.max(1,period.length)*100;return g.color+' '+start+'% '+stop+'%';});
 ring.style.background=segments.length?'conic-gradient('+segments.join(',')+')':'#e8e8ed';const center=el('div');center.append(el('strong',String(period.length)),el('small','Pedidos'));ring.append(center);ring.setAttribute('aria-hidden','true');holder.append(ring);const legend=el('div');legend.className='donut-legend';groups.forEach(g=>{const row=el('div');const dot=el('span');dot.style.backgroundColor=g.color;dot.className='legend-dot';row.append(dot,el('span',g.label),el('strong',String(g.orders.length)));legend.append(row);});holder.append(legend);
 const byClub=new Map();for(const p of activeProducts){const name=p.clubs?.name||'Outros';byClub.set(name,(byClub.get(name)||0)+1);}
 bars('#clubChart',[...byClub].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8).map(([label,value])=>({label,value})));
 bars('#fulfillmentChart',[{label:'Aguardando pagamento',value:pending.length,color:'#d48a16'},{label:'Pagos a enviar',value:activeOrders.filter(o=>o.payment_status==='paid'&&o.status==='confirmed').length},{label:'Enviados',value:activeOrders.filter(o=>o.status==='shipped').length,color:'#6577a0'},{label:'Entregues',value:activeOrders.filter(o=>o.status==='delivered').length,color:'#16834a'}]);
 const body=$('#recentRows');body.replaceChildren();for(const o of activeOrders.slice(0,5)){const row=el('tr');cell(row,o.id.slice(0,8));cell(row,new Date(o.created_at).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}));cell(row,money(o.total_cents));cell(row,paymentGroups.find(g=>g.ids.includes(o.payment_status))?.label||'Revisar');cell(row,states[o.status]||'Revisar');body.append(row);}
 if(!activeOrders.length){const row=el('tr');cell(row,'Nenhum pedido ativo.').colSpan=5;body.append(row);}
}
function renderFinance(){
 const paid=orders.filter(o=>o.payment_status==='paid'),pending=orders.filter(o=>['pending','creating','not_started'].includes(o.payment_status)),refunded=orders.filter(o=>['refunded','charged_back'].includes(o.payment_status));
 metricCards('#financeMetrics',[['Vendas pagas',money(sum(paid)),'Valor bruto · histórico','primary'],['Aguardando pagamento',money(sum(pending)),'Ainda não recebido'],['Ticket médio',money(paid.length?Math.round(sum(paid)/paid.length):0),'Por pedido pago'],['Reembolsados / contestados',money(sum(refunded)),'Valor original dos pedidos']]);
 bars('#financeChart',grouped(orders).map(g=>({label:g.label,value:sum(g.orders),color:g.color})),money);
}
function render(){renderDashboard();renderFinance();renderProducts();renderOrders();}
async function productAction(p,action,button){
 if(!allowed)return;
 if(action==='archive'&&!confirm('Excluir “'+map(p).name+'” do catálogo? O produto ficará indisponível para novas compras. O histórico de pedidos será preservado.'))return;
 button.disabled=true;const status=$('#productActionStatus');status.textContent='Processando…';
 try{const {error}=await client.rpc('erp_manage_product',{p_id:p.id,p_action:action});if(error)throw error;await load();status.textContent=action==='archive'?'Produto excluído da loja.':'Produto restaurado como oculto. Edite para voltar a publicá-lo.';}
 catch{status.textContent='Não foi possível alterar o produto. Atualize a lista e tente novamente.';}finally{button.disabled=false;}
}
function renderProducts(){
 const q=$('#search').value.trim().toLowerCase(),filter=$('#productFilter').value;
 const filtered=rows.filter(p=>(filter==='archived'?Boolean(p.archived_at):!p.archived_at&&(filter==='all'||(filter==='active'?p.active:!p.active)))&&(map(p).name+' '+(p.clubs?.name||'')).toLowerCase().includes(q));
 const total=Math.max(1,Math.ceil(filtered.length/20));page=Math.min(page,total-1);const body=$('#productRows');body.replaceChildren();
 for(const p of filtered.slice(page*20,page*20+20)){
  const row=el('tr');cell(row,map(p).name);cell(row,p.clubs?.name||'—');cell(row,p.price_cents===null?'Regra padrão':money(p.price_cents));cell(row,'Sob demanda');
  const status=el('span',p.archived_at?'Excluído':p.active?'Visível':'Oculto');status.className='order-state '+(p.active?'good':'neutral');cell(row,'').append(status);
  const group=el('div');group.className='order-actions';cell(row,'').append(group);
  if(p.archived_at){const restore=el('button','Restaurar');restore.className='order-secondary';restore.onclick=()=>productAction(p,'restore',restore);group.append(restore);}
  else{const edit=el('button','Editar');edit.className='order-secondary';edit.onclick=()=>open(p);const remove=el('button','Excluir');remove.className='order-delete';remove.onclick=()=>productAction(p,'archive',remove);group.append(edit,remove);}
  body.append(row);
 }
 if(!filtered.length){const row=el('tr');cell(row,'Nenhum produto encontrado.').colSpan=6;body.append(row);}
 $('#pageLabel').textContent=filtered.length+' produtos · Página '+(page+1)+' de '+total;$('#prev').disabled=page===0;$('#next').disabled=page+1>=total;
}
$('#search').oninput=()=>{page=0;renderProducts();};$('#productFilter').onchange=()=>{page=0;renderProducts();};$('#prev').onclick=()=>{page--;renderProducts();};$('#next').onclick=()=>{page++;renderProducts();};$('#reload').onclick=load;$('#newProduct').onclick=()=>open(null);$('#period').onchange=renderDashboard;$('#refreshDashboard').onclick=load;$('#refreshFinance').onclick=load;
function open(p){
 if(!allowed||p?.archived_at)return;editing=p;$('#editorTitle').textContent=p?'Editar produto':'Cadastrar produto';$('#name').value=p?map(p).name:'';$('#price').value=p?.price_cents==null?'':(p.price_cents/100).toFixed(2);$('#active').checked=p?p.active:false;
 const club=$('#club');club.replaceChildren();for(const c of clubs){const option=el('option',c.name);option.value=c.id;club.append(option);}if(p?.club_id)club.value=p.club_id;
 const holder=$('#categories');holder.replaceChildren();const selected=new Set((p?.product_categories||[]).map(c=>c.category_id));for(const c of cats){const label=el('label');label.className='check';const input=el('input');input.type='checkbox';input.value=c.id;input.checked=p?selected.has(c.id):c.id==='current';label.append(input,document.createTextNode(c.name));holder.append(label);}
 $('#images').value=(p?.product_images||[]).slice().sort((a,b)=>a.position-b.position).map(x=>x.path).join('\n');
 $('#variants').value=(p?.product_variants||[]).map(v=>v.size).join('\n');$('#editorStatus').textContent='';$('#editor').showModal();
}
$('#cancel').onclick=()=>$('#editor').close();
$('#productForm').onsubmit=async e=>{
 e.preventDefault();if(!allowed)return;const status=$('#editorStatus'),save=$('#save');save.disabled=true;
 try{
 const images=$('#images').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const variants=$('#variants').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{if(line.includes(',')||line.length>24)throw Error('Informe somente um tamanho por linha.');return {size:line.toUpperCase(),stock:null};});
 if(new Set(variants.map(v=>v.size)).size!==variants.length)throw Error('Não repita tamanhos.');
 const categories=Array.from(document.querySelectorAll('#categories input:checked'),e=>e.value);
 if(!categories.length)throw Error('Selecione uma categoria.');
 const price=$('#price').value;
 const payload={id:editing?.id||'manual-'+crypto.randomUUID(),name:$('#name').value.trim(),club_id:$('#club').value,price_cents:price===''?null:Math.round(Number(price)*100),active:$('#active').checked,categories,images,variants};
 const {error}=await client.rpc('erp_save_product',{p:payload});if(error)throw Error('Não foi possível salvar. Confira os campos e as permissões.');
 $('#editor').close();await load();message('Produto salvo.');
 }catch(e){status.textContent=e.message||'Erro ao salvar.';}finally{save.disabled=false;}
};
$('#showArchived').addEventListener('change',e=>{showArchived=e.target.checked;renderOrders();});
async function orderAction(o,action,button){
 if(!allowed)return;
 if(action==='archive'&&!confirm('Excluir pedido '+o.id.slice(0,8)+' da lista? O registro financeiro será preservado. Isso não cancela nem estorna pagamentos.'))return;
 button.disabled=true;
 const status=$('#orderActionStatus');status.textContent='Processando…';
 try{
  const session=await client.auth.getSession();if(!session.data.session)throw Error('Sessão encerrada.');
  const r=await fetch('/api/mercadopago/admin/order-action',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify({id:o.id,action})});
  const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível alterar o pedido.');
  await load();status.textContent={archive:'Pedido excluído da lista ativa.',restore:'Pedido restaurado.',ship:'Pedido marcado como enviado.',deliver:'Pedido marcado como entregue.'}[action];
 }catch(e){status.textContent=e.message||'Não foi possível alterar o pedido.';}finally{button.disabled=false;}
}
function renderOrders(){
 const body=$('#orderRows');body.replaceChildren();
 const visible=orders.filter(o=>Boolean(o.archived_at)===showArchived);
 const paymentLabels={not_started:'Sem pagamento',creating:'Criando',pending:'Aguardando pagamento',paid:'Pago',rejected:'Recusado',cancelled:'Cancelado',expired:'Expirado',refunded:'Reembolsado',charged_back:'Contestação',review:'Revisar'};
 function badge(td,label,tone){const span=el('span',label);span.className='order-state '+tone;td.append(span);}
 for(const o of visible){
  const row=el('tr');cell(row,o.id.slice(0,8));cell(row,new Date(o.created_at).toLocaleDateString('pt-BR'));cell(row,money(o.total_cents));
  badge(cell(row,''),paymentLabels[o.payment_status]||'Revisar',o.payment_status==='paid'?'good':(['creating','pending','review'].includes(o.payment_status)?'waiting':'neutral'));
  const detail=cell(row,'');
  if(o.delivery_data){const btn=el('button','Ver dados');btn.className='order-secondary';btn.onclick=()=>{const d=o.delivery_data;alert([d.name,d.cpf,d.address,d.city+' / '+d.state,d.cep].join('\n'));};detail.append(btn);}
  badge(cell(row,''),states[o.status]||'Revisar',o.status==='delivered'?'good':o.status==='confirmed'||o.status==='shipped'?'neutral':'waiting');
  const actions=cell(row,'');const group=el('div');group.className='order-actions';actions.append(group);
  function add(label,action,style){const btn=el('button',label);btn.className=style||'';btn.onclick=()=>orderAction(o,action,btn);group.append(btn);}
  if(o.archived_at)add('Restaurar','restore','order-secondary');
  else{
   if(o.payment_status==='paid'&&o.status==='confirmed')add('Marcar enviado','ship');
   if(o.payment_status==='paid'&&o.status==='shipped')add('Marcar entregue','deliver');
   add('Excluir','archive','order-delete');
  }
  body.append(row);
 }
 if(!visible.length){const tr=el('tr'),td=cell(tr,showArchived?'Nenhum pedido excluído.':'Nenhum pedido ativo.');td.colSpan=7;body.append(tr);}
}
verify().catch(()=>message('Não foi possível verificar a sessão.'));
})();
