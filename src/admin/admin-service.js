import { notFound } from "../common/errors.js";
// API-T14 / SCR-T12: 管理者。審査要確認一覧・停止/復旧・ジャンル承認。全操作を監査ログへ
export function createAdminService(store, auth, assets, genres, reviews){
  return {
    stuckReviews(token){ auth.requireAdmin(token); return reviews.checkTimeouts(); },
    needsReview(token){ auth.requireAdmin(token);
      return [...store.tables.products.values()].filter(p=>p.status==="in_review").map(p=>reviews.statusOf(p)); },
    decideReview(token, assetId, verdict){ const admin=auth.requireAdmin(token);
      const p=[...store.tables.products.values()].find(x=>x.publicId===assetId); if(!p) throw notFound("アセットが見つかりません");
      if(verdict==="approved") assets.transition(p,"published"); else if(verdict==="rejected") assets.transition(p,"rejected"); else throw notFound("判定が不正です");
      store.audit(admin.id,`admin.review_${verdict}`,"product",p.id); return assets.pub(p); },
    suspend(token, assetId){ const admin=auth.requireAdmin(token); const p=[...store.tables.products.values()].find(x=>x.publicId===assetId); if(!p) throw notFound("アセットが見つかりません"); assets.transition(p,"suspended"); store.audit(admin.id,"admin.suspend","product",p.id); return assets.pub(p); },
    restore(token, assetId){ const admin=auth.requireAdmin(token); const p=[...store.tables.products.values()].find(x=>x.publicId===assetId); if(!p) throw notFound("アセットが見つかりません"); assets.transition(p,"published"); store.audit(admin.id,"admin.restore","product",p.id); return assets.pub(p); },
    approveGenre(token,id){ return genres.decide(token,id,"approved"); },
    rejectGenre(token,id){ return genres.decide(token,id,"rejected"); },
    reports(token){ auth.requireAdmin(token); return []; },
    auditLogs(token){ auth.requireAdmin(token); return store.tables.auditLogs; },
  };
}
