/* Reconcile the local shopping cart only against an authenticated, paid order. */
(function(){
 'use strict';
 const CART='boleiro_lv_list',REV='boleiro_lv_cart_revision',PREFIX='boleiro_lv_checkout_v1:';
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const terminal=new Set(['cancelled','expired','refunded','charged_back']);
 let busy=false;
 function capture(){
  try{return {raw:localStorage.getItem(CART)||'[]',revision:localStorage.getItem(REV)||''};}catch{return null;}
 }
 function changed(){try{localStorage.setItem(REV,crypto.randomUUID());}catch{}}
 function remember(orderId,userId,snapshot){
  if(!uuid.test(orderId)||!uuid.test(userId)||!snapshot)return;
  try{
   const cart=JSON.parse(snapshot.raw);
   if(!Array.isArray(cart)||!cart.length)return;
   localStorage.setItem(PREFIX+orderId,JSON.stringify({userId,raw:snapshot.raw,revision:snapshot.revision}));
  }catch{}
 }
 function tracked(userId){
  const orders=[];
  try{for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   if(!key?.startsWith(PREFIX))continue;
   const id=key.slice(PREFIX.length);if(!uuid.test(id))continue;
   try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.userId===userId)orders.push(id);}catch{}
  }}catch{}
  return orders;
 }
 function settle(order,userId){
  if(!order||!uuid.test(order.id)||!uuid.test(userId))return false;
  try{
   const key=PREFIX+order.id,entry=JSON.parse(localStorage.getItem(key)||'null');
   if(!entry||entry.userId!==userId)return false;
   if(terminal.has(order.payment_status)){localStorage.removeItem(key);return false;}
   if(order.payment_status!=='paid')return false;
   const now=capture();
   // Do not empty a new or edited cart on a delayed confirmation.
   if(now&&now.revision===entry.revision&&now.raw===entry.raw){
    localStorage.setItem(CART,'[]');changed();
    localStorage.removeItem(key);
    window.dispatchEvent(new Event('boleiro:cart-paid'));
    return true;
   }
   // This paid order has been handled, but its old cart no longer exists unchanged.
   localStorage.removeItem(key);
  }catch{}
  return false;
 }
 async function reconcile(){
  if(busy||document.visibilityState==='hidden')return false;
  busy=true;let cleared=false;
  try{
   // Avoid auth/network work on ordinary visits without a recorded checkout.
   let any=false;
   for(let i=0;i<localStorage.length;i++){if(localStorage.key(i)?.startsWith(PREFIX)){any=true;break;}}
   if(!any)return false;
   const {data}=await window.BOLEIRO_AUTH.auth.getSession(),session=data.session;
   if(!session?.user?.id)return false;
   for(const id of tracked(session.user.id)){
    try{
     const response=await fetch('/api/mercadopago/order?id='+encodeURIComponent(id),{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout(12000)});
     if(!response.ok)continue;
     const order=await response.json();
     if(order.id===id)cleared=settle(order,session.user.id)||cleared;
    }catch{}
   }
  }catch{}finally{busy=false;}
  return cleared;
 }
 window.BOLEIRO_CART_PAYMENT={capture,changed,remember,settle,reconcile};
})();
