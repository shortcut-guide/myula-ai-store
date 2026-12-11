import { randomBytes } from "node:crypto";
import { ApiError, conflict, unauthorized } from "../common/errors.js";
import { hashPassword, verifyPassword } from "./password.js";
// API-T02 / DB-T02 / DB-T03
export function createAuthService(store){
  const attempts=new Map();
  const pub=(u)=>({ id:u.publicId, email:u.email, displayName:u.displayName, role:u.role, status:u.status });
  return {
    register({email,password,displayName}){
      if(!email||!password||password.length<8||!displayName) throw new ApiError(400,"VALIDATION_ERROR","メール・8文字以上のパスワード・表示名が必要です");
      const norm=String(email).toLowerCase();
      if([...store.tables.users.values()].some(u=>u.email===norm)) throw conflict("EMAIL_TAKEN","このメールアドレスは登録済みです");
      const u={ id:store.nextId(), ...store.base(), email:norm, displayName, role:"user", status:"active", passwordHash:hashPassword(password), deletedAt:null, profile:{bio:"",iconUrl:null}, sellerProfile:{payoutNote:null} };
      store.tables.users.set(u.id,u); store.audit(u.id,"user.register","user",u.id); return pub(u);
    },
    login({email,password}){
      const norm=String(email??"").toLowerCase(); const n=(attempts.get(norm)??0);
      if(n>=5) throw new ApiError(429,"RATE_LIMITED","試行回数が多すぎます。しばらく待って再試行してください");
      const u=[...store.tables.users.values()].find(x=>x.email===norm && !x.deletedAt);
      if(!u || !verifyPassword(password??"", u.passwordHash)){ attempts.set(norm,n+1); throw new ApiError(401,"INVALID_CREDENTIALS","メールアドレスまたはパスワードが正しくありません"); }
      attempts.delete(norm);
      const token=randomBytes(24).toString("hex");
      store.tables.sessions.set(token,{userId:u.id, createdAt:Date.now()});
      return { token, user: pub(u) };
    },
    logout(token){ store.tables.sessions.delete(token); },
    me(token){ return pub(this.requireUser(token)); },
    requireUser(token){
      const s=store.tables.sessions.get(token);
      if(!s) throw unauthorized();
      const u=store.tables.users.get(s.userId);
      if(!u||u.deletedAt||u.status!=="active") throw unauthorized("セッションが無効です。再ログインしてください");
      return u;
    },
    requireAdmin(token){ const u=this.requireUser(token); if(u.role!=="admin") throw new ApiError(403,"FORBIDDEN","運営権限が必要です"); return u; },
    makeAdmin(userId){ const u=store.tables.users.get(userId); u.role="admin"; return u; },
    linkIdentity(userId, provider, subject){ // DB-T03
      if(!store.tables.users.has(userId)) throw new ApiError(400,"FK_VIOLATION","存在しないユーザーです");
      if([...store.tables.identities.values()].some(i=>i.provider===provider&&i.providerSubject===subject)) throw conflict("IDENTITY_TAKEN","この外部識別子は使用済みです");
      const row={id:store.nextId(),...store.base(),userId,provider,providerSubject:subject};
      store.tables.identities.set(row.id,row); return row;
    },
    publicUser: pub,
  };
}
