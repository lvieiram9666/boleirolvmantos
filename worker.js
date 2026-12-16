export default {
  async fetch(request, env) {
    const url = new URL(request.url);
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
