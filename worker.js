const MENU_SOUNDS = Object.freeze({"hover":"https://www.myinstants.com/media/sounds/gta-sa-menu.mp3","select":"https://www.myinstants.com/media/sounds/gta-menu.mp3","back":"https://www.myinstants.com/media/sounds/menu_click.mp3"});
async function menuSound(request, kind, ctx) {
  if (!Object.hasOwn(MENU_SOUNDS,kind)) return new Response("Not found",{status:404});
  if (!["GET","HEAD"].includes(request.method)) return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
  const cacheUrl = new URL(request.url); cacheUrl.search = "";
  const cacheKey = new Request(cacheUrl.href,{method:"GET"});
  const cache = caches.default;
  let response;
  try { response = await cache.match(cacheKey); } catch {}
  if (!response) {
    try {
      const upstream = await fetch(MENU_SOUNDS[kind],{redirect:"error",signal:AbortSignal.timeout(8000)});
      if (!upstream.ok || !/^(audio\/|application\/octet-stream)/i.test(upstream.headers.get("Content-Type")||"")) throw Error("Audio unavailable");
      const bytes = await upstream.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength>2097152) throw Error("Unexpected audio size");
      response = new Response(bytes,{headers:{"Content-Type":"audio/mpeg","Content-Length":String(bytes.byteLength),"Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff"}});
      if(ctx)ctx.waitUntil(cache.put(cacheKey,response.clone()).catch(()=>{}));
    } catch { return new Response("Audio unavailable",{status:502,headers:{"Cache-Control":"no-store"}}); }
  }
  return request.method==="HEAD"?new Response(null,{headers:response.headers,status:response.status}):response;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/menu-sounds/")) {
      const kind=url.pathname.slice("/api/menu-sounds/".length);
      if (kind==="back" && ["GET","HEAD"].includes(request.method)) {
        const localUrl=new URL("/assets/audio/gta-menu-back.mp3",request.url);
        const local=await env.ASSETS.fetch(new Request(localUrl,request));
        if(local.ok && /^audio\//i.test(local.headers.get("Content-Type")||"")) return local;
      }
      return menuSound(request,kind,ctx);
    }
    if (url.pathname === "/api/health") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response(null, {status:405, headers:{Allow:"GET, HEAD"}});
      }
      return new Response(request.method === "HEAD" ? null : JSON.stringify({status:"ok"}), {
        headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}
      });
    }
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return new Response(JSON.stringify({error:"Not found"}), {status:404,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
    }
    return env.ASSETS.fetch(request);
  }
};
