import { createServer } from "node:http";
import { createApp } from "./app.js";
import { ok, errorBody } from "./common/response.js";
// 最小HTTPサーバ: 主要APIをJSONで公開（実運用は任意フレームワークへ載せ替え可能な境界）
const app=createApp();
const server=createServer(async (req,res)=>{
  const send=(status,body)=>{ res.writeHead(status,{"content-type":"application/json; charset=utf-8"}); res.end(JSON.stringify(body)); };
  try{
    const url=new URL(req.url,"http://localhost"); const token=(req.headers.authorization??"").replace("Bearer ","");
    const body=await new Promise((resolve)=>{ let d=""; req.on("data",c=>d+=c); req.on("end",()=>resolve(d?JSON.parse(d):{})); });
    if(req.method==="GET"&&url.pathname==="/api/v1/assets"){ const r=app.catalog.list(Object.fromEntries(url.searchParams)); return send(200, ok(r.items,{pagination:r.pagination})); }
    if(req.method==="GET"&&url.pathname==="/api/v1/genres") return send(200, ok(app.genres.listPublic()));
    if(req.method==="POST"&&url.pathname==="/api/v1/auth/register") return send(201, ok(app.auth.register(body)));
    if(req.method==="POST"&&url.pathname==="/api/v1/auth/login") return send(200, ok(app.auth.login(body)));
    if(req.method==="GET"&&url.pathname==="/api/v1/auth/me") return send(200, ok(app.auth.me(token)));
    if(req.method==="POST"&&url.pathname==="/api/v1/orders") return send(201, ok(app.orders.create(token,body,req.headers["idempotency-key"])));
    return send(404,{error:{code:"ROUTE_NOT_FOUND",message:"ルートが見つかりません",details:[]},meta:{}});
  }catch(e){ return send(e.status??500, errorBody(e)); }
});
if(import.meta.url===`file://${process.argv[1]}`) server.listen(process.env.PORT??3000, ()=>console.log("myula-ai-store listening"));
export { server };
