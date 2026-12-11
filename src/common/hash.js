import { createHash, createHmac, timingSafeEqual } from "node:crypto";
export const sha256=(s)=>createHash("sha256").update(String(s)).digest("hex");
export const hmac=(secret,s)=>createHmac("sha256",secret).update(String(s)).digest("hex");
export function safeEqual(a,b){ const x=Buffer.from(String(a)), y=Buffer.from(String(b)); return x.length===y.length && timingSafeEqual(x,y); }
