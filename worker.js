import { paymentRoute } from './payments.js';
import { dispatchSupplierOrders } from './supplier-whatsapp.js';
const MENU_SOUNDS = Object.freeze({"hover":"https://www.myinstants.com/media/sounds/gta-sa-menu.mp3","select":"https://www.myinstants.com/media/sounds/gta-menu.mp3"});
const LOCAL_SOUNDS=Object.freeze({hover:"/assets/audio/gta-menu-hover.mp3",select:"/assets/audio/gta-menu-select.mp3",back:"/assets/audio/gta-menu-back.mp3"});
async function menuSound(request,kind,env,ctx){
  if(!Object.hasOwn(LOCAL_SOUNDS,kind))return new Response("Not found",{status:404});
  if(!["GET","HEAD"].includes(request.method))return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
  const local=await env.ASSETS.fetch(new Request(new URL(LOCAL_SOUNDS[kind],request.url),{method:request.method}));
  if(local.ok&&/^audio\//i.test(local.headers.get("Content-Type")||"")){
    const headers=new Headers(local.headers);headers.set("Cache-Control","public,max-age=604800");headers.set("X-Audio-Source","local");
    return new Response(local.body,{status:local.status,headers});
  }
  if(!Object.hasOwn(MENU_SOUNDS,kind))return new Response("Audio unavailable",{status:502,headers:{"Cache-Control":"no-store"}});
  const cacheUrl=new URL(request.url);cacheUrl.search="?v=10";
  const key=new Request(cacheUrl.href);
  let cached;try{cached=await caches.default.match(key);}catch{}
  if(cached)return request.method==="HEAD"?new Response(null,{headers:cached.headers}):cached;
  try{
    const upstream=await fetch(MENU_SOUNDS[kind],{redirect:"follow",signal:AbortSignal.timeout(8000),cf:{cacheEverything:true,cacheTtl:604800}});
    if(!upstream.ok)throw Error("Audio unavailable");
    const bytes=new Uint8Array(await upstream.arrayBuffer());
    if(bytes.length<16||bytes.length>2097152||!((bytes[0]===73&&bytes[1]===68&&bytes[2]===51)||(bytes[0]===255&&(bytes[1]&224)===224)))throw Error("Invalid MP3");
    const response=new Response(bytes,{headers:{"Content-Type":"audio/mpeg","Content-Length":String(bytes.length),"Cache-Control":"public,max-age=604800","X-Content-Type-Options":"nosniff","X-Audio-Source":"upstream"}});
    if(ctx)ctx.waitUntil(caches.default.put(key,response.clone()).catch(()=>{}));
    return request.method==="HEAD"?new Response(null,{headers:response.headers}):response;
  }catch{return new Response("Audio unavailable",{status:502,headers:{"Cache-Control":"no-store"}});}
}
export default {
  async scheduled(controller,env,ctx){ctx.waitUntil(dispatchSupplierOrders(env));},
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    if(url.pathname.startsWith("/api/mercadopago/"))return paymentRoute(request,env);
    if(url.pathname.startsWith("/api/menu-sounds/"))return menuSound(request,url.pathname.slice("/api/menu-sounds/".length),env,ctx);
    if(url.pathname==="/api/health"){
      if(!["GET","HEAD"].includes(request.method))return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
      return new Response(request.method==="HEAD"?null:JSON.stringify({status:"ok"}),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
    }
    if(url.pathname==="/api"||url.pathname.startsWith("/api/"))return new Response(JSON.stringify({error:"Not found"}),{status:404,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
    return env.ASSETS.fetch(request);
  }
};
