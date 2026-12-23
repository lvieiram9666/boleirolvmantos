// Server-side only. Deliberately disabled until secrets and activation date are configured.
async function rpc(env,name,body){
 const headers={apikey:env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'};
 if(!env.SUPABASE_SECRET_KEY.startsWith('sb_secret_'))headers.Authorization='Bearer '+env.SUPABASE_SECRET_KEY;
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('supplier_db_error');
 return r.json();
}
function configuration(env){
 if(env.WA_SUPPLIER_ENABLED!=='true')return null;
 const c={token:env.WA_ACCESS_TOKEN,phone:env.WA_PHONE_NUMBER_ID,to:env.WA_SUPPLIER_NUMBER,template:env.WA_SUPPLIER_TEMPLATE,version:env.WA_GRAPH_VERSION,since:env.WA_SUPPLIER_START_AT,language:env.WA_SUPPLIER_LANGUAGE||'pt_BR'};
 if(!c.token||!/^\d{5,30}$/.test(c.phone||'')||!/^\d{8,15}$/.test(c.to||'')||!/^[a-z0-9_]{1,100}$/.test(c.template||'')||!/^v\d+\.\d+$/.test(c.version||'')||!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(c.since||'')||!Number.isFinite(Date.parse(c.since))||!/^[a-z]{2}(_[A-Z]{2})?$/.test(c.language)||!env.SUPABASE_SECRET_KEY||!env.SUPABASE_URL)throw Error('supplier_configuration_incomplete');
 return c;
}
const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim();
export function supplierOrderDetails(items){
 if(!Array.isArray(items)||!items.length)throw Error('empty_order');
 const details=items.map(i=>{
  if(!Number.isInteger(i.quantity)||i.quantity<1||!clean(i.product_name)||!clean(i.size))throw Error('invalid_order_item');
  const c=i.customization||{};
  return [i.quantity+'x '+clean(i.product_name),'ref. '+clean(i.product_id),'tam. '+clean(i.size),c.customName?'nome na camisa: '+clean(c.customName):'',c.customNumber?'número na camisa: '+clean(c.customNumber):'',c.extraCustomization?'extra: '+clean(c.extraCustomization):''].filter(Boolean).join(' / ');
 }).join('; ');
 // The full message must fit the approved template. Never silently omit items.
 if(details.length>850)throw Error('order_too_long');
 return details;
}
export async function dispatchSupplierOrders(env){
 const c=configuration(env);if(!c)return;
 for(let n=0;n<3;n++){
  const job=await rpc(env,'supplier_claim_whatsapp_order',{p_since:c.since});
  if(!job)return;
  let state='review',messageId=null,error=null;
  try{
   const details=supplierOrderDetails(job.items);
   const r=await fetch('https://graph.facebook.com/'+c.version+'/'+c.phone+'/messages',{
    method:'POST',headers:{Authorization:'Bearer '+c.token,'Content-Type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:c.to,type:'template',template:{name:c.template,language:{code:c.language},components:[{type:'body',parameters:[{type:'text',text:job.order_id},{type:'text',text:details}]}]}}),
    signal:AbortSignal.timeout(12000)
   });
   const data=await r.json();const id=data?.messages?.[0]?.id;
   if(r.ok&&typeof id==='string'&&id.length<=512&&id.length>0){state='accepted';messageId=id;}
   else error='meta_http_'+r.status+(Number.isInteger(data?.error?.code)?'_'+data.error.code:'');
  }catch(e){error=['empty_order','invalid_order_item','order_too_long'].includes(e.message)?e.message:'send_result_uncertain';}
  // An ambiguous network outcome is never retried automatically, to avoid ordering twice.
  await rpc(env,'supplier_finish_whatsapp_order',{p_order:job.order_id,p_state:state,p_message_id:messageId,p_error:error});
 }
}
