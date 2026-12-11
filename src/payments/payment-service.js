import { ApiError, notFound, unauthorized } from "../common/errors.js";
import { config } from "../config.js";
import { hmac, safeEqual } from "../common/hash.js";
// API-T10 / DB-T11: 決済Webhook。署名検証・金額照合・provider ID UNIQUEで冪等。カード情報は扱わない
export function createPaymentService(store, orders){
  return {
    sign:(eventId,orderId,amount,provider="mock-pay")=>hmac(config.paymentSecret,`${eventId}.${orderId}.${amount}.${provider}`),
    webhook({eventId, orderId, amount, provider="mock-pay"}, signature){
      if(!safeEqual(hmac(config.paymentSecret,`${eventId}.${orderId}.${amount}.${provider}`), signature??"")) throw unauthorized("署名が不正です");
      if([...store.tables.payments.values()].some(p=>p.provider===provider&&p.providerPaymentId===eventId)) return { alreadyProcessed:true };
      const o=[...store.tables.orders.values()].find(x=>x.publicId===orderId); if(!o) throw notFound("注文が見つかりません");
      const pay={id:store.nextId(),...store.base(),orderId:o.id,provider,providerPaymentId:eventId,amount,currency:"JPY",status:"processing"};
      store.tables.payments.set(pay.id,pay);
      if(Number(amount)!==Number(o.totalAmount)){ pay.status="failed"; store.audit(null,"payment.amount_mismatch","order",o.id,{amount,expected:o.totalAmount}); return { alreadyProcessed:false, flagged:"AMOUNT_MISMATCH" }; }
      pay.status="succeeded"; orders.transition(o,"paid");
      for(const item of store.tables.orderItems.filter(i=>i.orderId===o.id)){
        if(![...store.tables.licenses.values()].some(l=>l.orderItemId===item.id)){
          const lic={id:store.nextId(),...store.base(),orderItemId:item.id,buyerId:o.buyerId,productId:item.productId,status:"active",grantedAt:new Date().toISOString()};
          store.tables.licenses.set(lic.id,lic);
        } }
      store.audit(null,"payment.succeeded","order",o.id); store.outbox("order.paid","order",o.id);
      return { alreadyProcessed:false, orderStatus:o.status }; },
    fail(orderPublicId){ const o=[...store.tables.orders.values()].find(x=>x.publicId===orderPublicId); if(!o) throw notFound("注文が見つかりません"); orders.transition(o,"payment_failed"); return orders.pub(o); },
    refund({orderId, amount, providerRefundId, provider="mock-pay"}){ const o=[...store.tables.orders.values()].find(x=>x.publicId===orderId); if(!o) throw notFound("注文が見つかりません");
      const paid=[...store.tables.payments.values()].find(p=>p.orderId===o.id&&p.status==="succeeded"); if(!paid) throw new ApiError(409,"NOT_PAID","支払い済み注文ではありません");
      // 再送（冪等）の確認を上限確認より先に行う。正しい再送を上限エラーで断らないため
      if(store.tables.refunds.some(r=>r.provider===provider&&r.providerRefundId===providerRefundId)) return { alreadyProcessed:true };
      const refunded=store.tables.refunds.filter(r=>r.paymentId===paid.id&&r.status==="succeeded").reduce((s,r)=>s+Number(r.amount),0);
      if(refunded+Number(amount)>Number(paid.amount)) throw new ApiError(409,"REFUND_EXCEEDS_PAYMENT","返金累計が決済額を超えます");
      store.tables.refunds.push({id:store.nextId(),paymentId:paid.id,provider,providerRefundId,amount,status:"succeeded"});
      const isFullRefund=refunded+Number(amount)>=Number(paid.amount);
      orders.transition(o, isFullRefund?"refunded":"partially_refunded");
      // 金額と権利の対応表: 部分返金=ライセンス維持（active）／全額返金=ライセンス剥奪（revoked）
      if(isFullRefund) for(const lic of store.tables.licenses.values()) if(store.tables.orderItems.some(i=>i.orderId===o.id&&i.id===lic.orderItemId)) lic.status="revoked";
      return { alreadyProcessed:false, orderStatus:o.status }; },
    paymentStatus(token, orderId, auth){ const u=auth.requireUser(token); const o=[...store.tables.orders.values()].find(x=>x.publicId===orderId&&x.buyerId===u.id); if(!o) throw notFound("注文が見つかりません"); return { orderId:o.publicId, status:o.status }; },
  };
}
