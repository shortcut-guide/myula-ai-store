import { ApiError, badRequest, conflict, notFound } from "../common/errors.js";
// API-T12 / DB-T14: 購入者のみレビュー可、二重投稿409、お気に入りは冪等
export function createProductReviewService(store, auth){
  const pub=(r)=>({ id:r.publicId, assetId:r.productPublicId, rating:r.rating, body:r.body, createdAt:r.createdAt });
  return { pub,
    create(token, assetId, {rating, body=""}){ const u=auth.requireUser(token);
      const p=[...store.tables.products.values()].find(x=>x.publicId===assetId); if(!p) throw notFound("アセットが見つかりません");
      if(![...store.tables.licenses.values()].some(l=>l.buyerId===u.id&&l.productId===p.id&&l.status==="active")) throw new ApiError(403,"NOT_PURCHASED","購入者のみレビューできます");
      if(!Number.isInteger(rating)||rating<1||rating>5) throw badRequest("評価は1〜5の整数です");
      if([...store.tables.productReviews.values()].some(r=>r.productId===p.id&&r.buyerId===u.id)) throw conflict("REVIEW_EXISTS","レビュー済みです。編集は更新で行ってください");
      const r={id:store.nextId(),...store.base(),productId:p.id,productPublicId:p.publicId,buyerId:u.id,rating,body};
      store.tables.productReviews.set(r.id,r); return pub(r); },
    list(assetId){ return [...store.tables.productReviews.values()].filter(r=>r.productPublicId===assetId).map(pub); },
    update(token, reviewId, patch){ const u=auth.requireUser(token); const r=[...store.tables.productReviews.values()].find(x=>x.publicId===reviewId&&x.buyerId===u.id); if(!r) throw notFound("レビューが見つかりません");
      if(patch.rating!==undefined){ if(!Number.isInteger(patch.rating)||patch.rating<1||patch.rating>5) throw badRequest("評価は1〜5の整数です"); r.rating=patch.rating; }
      if(patch.body!==undefined) r.body=patch.body; store.touch(r); return pub(r); },
    remove(token, reviewId){ const u=auth.requireUser(token); const r=[...store.tables.productReviews.values()].find(x=>x.publicId===reviewId&&x.buyerId===u.id); if(!r) throw notFound("レビューが見つかりません"); store.tables.productReviews.delete(r.id); },
    favorite(token, assetId){ const u=auth.requireUser(token); const key=`${u.id}:${assetId}`; store.tables.favorites.add(key); return { favorited:true }; },
    aggregate(assetId){ const rs=[...store.tables.productReviews.values()].filter(r=>r.productPublicId===assetId); return { average: rs.length? rs.reduce((s,r)=>s+r.rating,0)/rs.length:null, count: rs.length }; },
  };
}
