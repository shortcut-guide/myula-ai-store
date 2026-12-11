import { badRequest, conflict, notFound } from "../common/errors.js";
import { config } from "../config.js";
// API-T13 / DB-T13: 売上。手数料率は注文確定時にスナップショットし遡及再計算しない
export function createSalesService(store, auth){
  const paidItems=(sellerId)=>store.tables.orderItems.filter(i=>{ const o=store.tables.orders.get(i.orderId); const p=store.tables.products.get(i.productId); return o && (o.status==="paid"||o.status==="partially_refunded") && p?.sellerId===sellerId; });
  return {
    list(token){ const u=auth.requireUser(token); return paidItems(u.id).map(i=>({ assetId:i.productPublicId, title:i.titleSnapshot, priceAmount:i.priceAmount, feeRate: store.tables.orders.get(i.orderId).feeRate })); },
    summary(token){ const u=auth.requireUser(token); const items=paidItems(u.id);
      const gross=items.reduce((s,i)=>s+Number(i.priceAmount),0);
      const fee=items.reduce((s,i)=>s+Number(i.priceAmount)*(store.tables.orders.get(i.orderId).feeRate??config.platformFeeRate),0);
      return { grossAmount:gross, feeAmount:Math.round(fee), payoutAmount:gross-Math.round(fee), currency:"JPY", feeRate:config.platformFeeRate }; },
    assetSales(token, assetId){ const u=auth.requireUser(token); const p=[...store.tables.products.values()].find(x=>x.publicId===assetId&&x.sellerId===u.id); if(!p) throw notFound("アセットが見つかりません");
      const items=paidItems(u.id).filter(i=>i.productId===p.id); return { assetId, count:items.length, grossAmount:items.reduce((s,i)=>s+Number(i.priceAmount),0) }; },
    createPayout(token,{periodStart,periodEnd}){ const u=auth.requireUser(token);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(periodStart??"")||!/^\d{4}-\d{2}-\d{2}$/.test(periodEnd??"")||periodStart>periodEnd) throw badRequest("売上計上の期間（開始≦終了）が正しくありません");
      if([...store.tables.payouts.values()].some(x=>x.sellerId===u.id&&x.periodStart===periodStart&&x.periodEnd===periodEnd&&x.currency==="JPY")) throw conflict("PAYOUT_EXISTS","同一期間の売上計上は二重に行えません");
      // 期間内の売上だけを数える（注文日が periodStart〜periodEnd の明細のみ）。期間外を含めると別期間で二重計上できる
      const items=paidItems(u.id).filter(i=>{ const day=String(store.tables.orders.get(i.orderId).createdAt).slice(0,10); return day>=periodStart && day<=periodEnd; });
      const gross=items.reduce((s,i)=>s+Number(i.priceAmount),0);
      const fee=Math.round(items.reduce((s,i)=>s+Number(i.priceAmount)*(store.tables.orders.get(i.orderId).feeRate??config.platformFeeRate),0));
      // 手数料率は注文時点のスナップショットから導く（現在のconfig値で過去分を計算し直さない）
      const feeRate=gross>0 ? Math.round((fee/gross)*10000)/10000 : config.platformFeeRate;
      const row={id:store.nextId(),...store.base(),sellerId:u.id,periodStart,periodEnd,grossAmount:gross,platformFeeAmount:fee,payoutAmount:gross-fee,currency:"JPY",status:"calculated",feeRate};
      store.tables.payouts.set(row.id,row); return { periodStart, periodEnd, grossAmount:row.grossAmount, platformFeeAmount:row.platformFeeAmount, payoutAmount:row.payoutAmount, check: row.grossAmount-row.platformFeeAmount===row.payoutAmount }; },
  };
}
