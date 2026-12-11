import { notFound } from "../common/errors.js";
import { paginate, sortItems, validateSort } from "../common/pagination.js";
// API-T08 / SCR-T02/T04: 公開分(published)のみ。下書き・審査中・停止は詳細でも404
export function createCatalogService(store, assets){
  const published=()=>[...store.tables.products.values()].filter(p=>p.status==="published");
  return {
    list({q, genreId, sort, page, limit}={}){ validateSort(sort);
      let items=published();
      if(q) items=items.filter(p=>(p.title+" "+p.description).toLowerCase().includes(String(q).toLowerCase()));
      if(genreId) items=items.filter(p=>store.tables.productGenres.some(r=>r.productId===p.id&&r.genrePublicId===genreId));
      items=sortItems(items.map(p=>assets.pub(p)), sort);
      const {items:pageItems, pagination}=paginate(items,{page,limit});
      return { items:pageItems, pagination }; },
    detail(id){ const p=published().find(x=>x.publicId===id); if(!p) throw notFound("アセットが見つかりません");
      const reviews=[...store.tables.productReviews.values()].filter(r=>r.productId===p.id);
      const avg=reviews.length? reviews.reduce((s,r)=>s+r.rating,0)/reviews.length : null;
      return { ...assets.pub(p), ratingAverage:avg, ratingCount:reviews.length, sampleNote:"サンプルは購入前に確認できる範囲のみ表示します" }; },
  };
}
