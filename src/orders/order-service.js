import { conflict, notFound, unprocessable } from "../common/errors.js";
// API-T09 / DB-T10: 注文。冪等キー必須、価格はサーバ側現在価格で確定、状態遷移ガード
const TRANSITIONS={ pending_payment:["paid","payment_failed","cancelled"], paid:["refunded","partially_refunded"], payment_failed:["pending_payment","cancelled"], partially_refunded:["refunded","partially_refunded"], cancelled:[], refunded:[] };
export function createOrderService(store, auth, assets, idem){
  const pub=(o)=>({ id:o.publicId, buyerId:o.buyerPublicId, status:o.status, totalAmount:o.totalAmount, currency:o.currency,
    feeRate:o.feeRate, items: store.tables.orderItems.filter(i=>i.orderId===o.id).map(i=>({assetId:i.productPublicId,title:i.titleSnapshot,priceAmount:i.priceAmount})) });
  return { pub,
    transition(o,to){ if(!TRANSITIONS[o.status]?.includes(to)) throw conflict("INVALID_TRANSITION",`注文遷移 ${o.status} -> ${to} は許可されていません`); o.status=to; store.touch(o); },
    create(token,{assetId}, idempotencyKey){ const u=auth.requireUser(token);
      return idem.execute(u.id, idempotencyKey, {assetId}, ()=>{
        const p=[...store.tables.products.values()].find(x=>x.publicId===assetId);
        if(!p||p.status!=="published") throw conflict("NOT_PURCHASABLE","販売中ではないアセットです");
        if(p.sellerId===u.id) throw unprocessable("CANNOT_BUY_OWN","自分のアセットは購入できません");
        if([...store.tables.licenses.values()].some(l=>l.buyerId===u.id&&l.productId===p.id&&l.status==="active")) throw conflict("ALREADY_OWNED","購入済みです");
        const price=assets.currentPrice(p);
        const o={id:store.nextId(),...store.base(),buyerId:u.id,buyerPublicId:u.publicId,status:"pending_payment",totalAmount:price,currency:"JPY",feeRate:store.feeRateSnapshot,idempotencyKey};
        store.tables.orders.set(o.id,o);
        store.tables.orderItems.push({id:store.nextId(),orderId:o.id,productId:p.id,productPublicId:p.publicId,priceAmount:price,currency:"JPY",titleSnapshot:p.title});
        store.audit(u.id,"order.create","order",o.id); return pub(o);
      }); },
    listMine(token){ const u=auth.requireUser(token); return [...store.tables.orders.values()].filter(o=>o.buyerId===u.id).map(pub); },
    getMine(token,id){ const u=auth.requireUser(token); const o=[...store.tables.orders.values()].find(x=>x.publicId===id&&x.buyerId===u.id); if(!o) throw notFound("注文が見つかりません"); return pub(o); },
    owns(userId, productId){ return [...store.tables.licenses.values()].some(l=>l.buyerId===userId&&l.productId===productId&&l.status==="active"); },
  };
}
