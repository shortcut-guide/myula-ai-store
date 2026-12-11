import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
// パスワードはハッシュ保存のみ。平文は保存・返却・記録しない
export const hashPassword=(pw)=>{ const salt=randomBytes(16).toString("hex"); return `${salt}:${scryptSync(pw,salt,32).toString("hex")}`; };
export function verifyPassword(pw, stored){ const [salt,hash]=String(stored).split(":"); if(!salt||!hash) return false; const c=scryptSync(pw,salt,32); const e=Buffer.from(hash,"hex"); return c.length===e.length && timingSafeEqual(c,e); }
