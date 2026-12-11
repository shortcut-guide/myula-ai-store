import { randomBytes } from "node:crypto";
import { ApiError, forbidden, notFound } from "../common/errors.js";
import { config } from "../config.js";
import { sha256 } from "../common/hash.js";
// API-T11 / DB-T12: 購入者限定ダウンロード。トークンはハッシュのみ保存、15分・回数上限
export function createDownloadService(store, auth){
  return {
    listPurchases(token){ const u=auth.requireUser(token);
      return [...store.tables.licenses.values()].filter(l=>l.buyerId===u.id).map(l=>{ const p=store.tables.products.get(l.productId); return { purchaseId:l.publicId, assetId:p?.publicId, title:p?.title, status:l.status, grantedAt:l.grantedAt }; }); },
    issueDownload(token, purchaseId){ const u=auth.requireUser(token);
      const lic=[...store.tables.licenses.values()].find(l=>l.publicId===purchaseId);
      if(!lic||lic.buyerId!==u.id) throw notFound("購入情報が見つかりません");
      if(lic.status!=="active"){ const o=store.tables.orderItems.find(i=>i.id===lic.orderItemId); void o; throw new ApiError(403,"REFUNDED","返金済みのためダウンロードできません"); }
      const raw=randomBytes(24).toString("hex");
      const t={id:store.nextId(),...store.base(),licenseId:lic.id,tokenHash:sha256(raw),expiresAt:Date.now()+config.downloadUrlTtlMs,maxDownloads:5,usedCount:0,revokedAt:null};
      store.tables.downloadTokens.set(t.id,t);
      return { url:`mock-signed://download/${raw}`, token:raw, expiresAt:new Date(t.expiresAt).toISOString() }; },
    redeem(rawToken, now=Date.now()){ const t=[...store.tables.downloadTokens.values()].find(x=>x.tokenHash===sha256(rawToken));
      if(!t||t.revokedAt||t.expiresAt<now) throw forbidden("ダウンロードリンクが無効または期限切れです。再発行してください");
      if(t.usedCount>=t.maxDownloads) throw forbidden("ダウンロード回数の上限に達しました");
      t.usedCount+=1; return { ok:true, usedCount:t.usedCount }; },
    license(token, purchaseId){ const u=auth.requireUser(token); const lic=[...store.tables.licenses.values()].find(l=>l.publicId===purchaseId&&l.buyerId===u.id); if(!lic) throw notFound("購入情報が見つかりません");
      return { purchaseId:lic.publicId, status:lic.status, grantedAt:lic.grantedAt, terms:"購入者本人の利用範囲内（種別詳細はUNC）" }; },
    cleanupExpired(now=Date.now()){ let n=0; for(const [id,t] of store.tables.downloadTokens) if(t.expiresAt<now){ store.tables.downloadTokens.delete(id); n++; } return n; },
  };
}
