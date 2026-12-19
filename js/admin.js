(function(){
'use strict';
const $=s=>document.querySelector(s), money=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
const message=s=>{$('#status').textContent=s;};
if(!window.supabase){message('Serviço de autenticação indisponível.');return;}
const client=window.supabase.createClient("https://gmmnfmaoyidnwxeknwvl.supabase.co","sb_publishable_yVpBVqRzdKe4sepZ_2KqLA_vhzftTMb",{auth:{storageKey:'boleiro-erp-auth-v1',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
let rows=[],clubs=[],cats=[],orders=[],page=0,editing=null,allowed=false,request=0;
const fields=window.BOLEIRO_CATALOG_FIELDS,readAll=window.BOLEIRO_READ_ALL,map=window.BOLEIRO_CATALOG_MAP;
const states={pending:'Pendente',confirmed:'Confirmado',shipped:'Enviado',delivered:'Entregue',cancelled:'Cancelado'};
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;}
function cell(row,value){const td=el('td',value);row.append(td);return td;}
function gate(on){allowed=on;$('#login').hidden=on;$('#erp').hidden=!on;if(!on){rows=[];orders=[];$('#productRows').replaceChildren();$('#orderRows').replaceChildren();$('#metrics').replaceChildren();if($('#editor').open)$('#editor').close();}}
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
$('#paymentDiagnostics')?.addEventListener('click',async()=>{const target=$('#paymentDiagnosticResult');target.textContent='Verificando…';try{const s=await client.auth.getSession();const response=await fetch('/api/mercadopago/diagnostics',{headers:{Authorization:'Bearer '+s.data.session.access_token}});const d=await response.json();if(!response.ok)throw Error(d.error);target.textContent='Segredos: '+(d.secrets?'presentes':'incompletos')+' | Banco: '+(d.database?'OK':'falha')+' | Mercado Pago: '+(d.mercado_pago?'credencial aceita':'não validada')+' | Cobranças: '+(d.live?'ativas':'bloqueadas para testes')+(d.pix?.checked?' | Pix: '+(d.pix.available?'ativo':'não disponível')+(d.pix.min_cents!==null?' | Mínimo Pix: '+money(d.pix.min_cents):''):' | Pix: não foi possível consultar')+(d.latest?' | Último pedido: '+money(d.latest.total_cents)+' — '+(d.latest.provider_status||d.latest.local_status)+(d.latest.provider_detail?' / '+d.latest.provider_detail:'')+(d.latest.pix_generated?' | Código Pix gerado':'')+(d.latest.payment_methods?.length?' | Transações: '+d.latest.payment_methods.map(x=>[x.id,x.status,x.detail].filter(Boolean).join('/')).join(', '):''):'');}catch{target.textContent='Não foi possível verificar a integração.';}});
$('#logout').onclick=async()=>{request++;gate(false);await client.auth.signOut();message('Sessão encerrada.');};
client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||!session){request++;gate(false);}});
function tab(id){if(!allowed)return;document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==id);}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
async function load(){
 if(!allowed)return;
 try{
 const generation=request;
 const data=await Promise.all([
 readAll(()=>client.from('products').select(fields).order('sort_order').order('id')),
 readAll(()=>client.from('clubs').select('id,name').order('name')),
 readAll(()=>client.from('categories').select('id,name').order('name')),
 readAll(()=>client.from('orders').select('id,status,total_cents,created_at,payment_status,payment_provider,delivery_data,mp_order_id').order('created_at',{ascending:false}).order('id'))]);
 if(!allowed||generation!==request)return;
 [rows,clubs,cats,orders]=data;render();message('');
 }catch{message('Não foi possível carregar os dados do ERP.');}
}
function render(){
 const metrics=$('#metrics');metrics.replaceChildren();
 const values=[['Produtos',rows.length],['Ativos',rows.filter(p=>p.active).length],['Clubes',clubs.length],['Pedidos',orders.length]];
 for(const [k,v] of values){const d=el('div');d.append(el('small',k),el('strong',String(v)));metrics.append(d);}
 renderProducts();renderOrders();
}
function renderProducts(){
 const q=$('#search').value.trim().toLowerCase();
 const filtered=rows.filter(p=>(map(p).name+' '+(p.clubs?.name||'')).toLowerCase().includes(q));
 const total=Math.max(1,Math.ceil(filtered.length/20));page=Math.min(page,total-1);const body=$('#productRows');body.replaceChildren();
 for(const p of filtered.slice(page*20,page*20+20)){
  const row=el('tr');
  cell(row,map(p).name);cell(row,p.clubs?.name||'—');cell(row,p.price_cents===null?'Regra padrão':money(p.price_cents));cell(row,'Sob demanda');cell(row,p.active?'Sim':'Não');const edit=el('button','Editar');edit.onclick=()=>open(p);cell(row,'').append(edit);body.append(row);
 }
 $('#pageLabel').textContent=filtered.length+' produtos · Página '+(page+1)+' de '+total;$('#prev').disabled=page===0;$('#next').disabled=page+1>=total;
}
$('#search').oninput=()=>{page=0;renderProducts();};$('#prev').onclick=()=>{page--;renderProducts();};$('#next').onclick=()=>{page++;renderProducts();};$('#reload').onclick=load;$('#newProduct').onclick=()=>open(null);
function open(p){
 if(!allowed)return;editing=p;$('#editorTitle').textContent=p?'Editar produto':'Cadastrar produto';$('#name').value=p?map(p).name:'';$('#price').value=p?.price_cents==null?'':(p.price_cents/100).toFixed(2);$('#active').checked=p?p.active:false;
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
function renderOrders(){
 const body=$('#orderRows');body.replaceChildren();
 for(const o of orders){const row=el('tr');cell(row,o.id.slice(0,8));cell(row,new Date(o.created_at).toLocaleDateString('pt-BR'));cell(row,money(o.total_cents));const paymentLabels={not_started:'Sem pagamento',creating:'Criando',pending:'Aguardando pagamento',paid:'Pago',rejected:'Recusado',cancelled:'Cancelado',expired:'Expirado',refunded:'Reembolsado',charged_back:'Contestação',review:'Revisar'};cell(row,paymentLabels[o.payment_status]||'Revisar');const detail=cell(row,'');if(o.delivery_data){const btn=el('button','Entrega');btn.onclick=()=>{const d=o.delivery_data;alert([d.name,d.cpf,d.address,d.city+' / '+d.state,d.cep].join('\n'));};detail.append(btn);}const sel=el('select');for(const [k,v] of Object.entries(states)){const opt=el('option',v);opt.value=k;sel.append(opt);}sel.value=o.status;cell(row,'').append(sel);const save=el('button','Salvar');save.onclick=async()=>{if(!allowed)return;save.disabled=true;try{const {error}=await client.from('orders').update({status:sel.value}).eq('id',o.id).select('id').single();if(error)throw error;await load();message('Status atualizado.');}catch{message('Não foi possível atualizar o pedido.');}finally{save.disabled=false;}};cell(row,'').append(save);body.append(row);}
 if(!orders.length){const tr=el('tr'),td=cell(tr,'Nenhum pedido registrado no banco.');td.colSpan=7;body.append(tr);}
}
verify().catch(()=>message('Não foi possível verificar a sessão.'));
})();
