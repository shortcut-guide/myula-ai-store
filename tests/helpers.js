import { createApp } from "../src/app.js";
export function setup(){ const app=createApp();
  const seller=app.auth.register({email:"seller@example.com",password:"password123",displayName:"出品者"});
  const sLogin=app.auth.login({email:"seller@example.com",password:"password123"});
  const buyer=app.auth.register({email:"buyer@example.com",password:"password123",displayName:"購入者"});
  const bLogin=app.auth.login({email:"buyer@example.com",password:"password123"});
  return { app, seller, buyer, sToken:sLogin.token, bToken:bLogin.token };
}
export function publishedAsset(app, sToken, price=1000){
  const a=app.assets.create(sToken,{title:"時短プロンプト集",description:"業務を短縮する",priceAmount:price});
  app.assets.completeUpload(sToken,a.id,{storageKey:`k-${a.id}`,fileName:"pack.zip",content:"asset-bytes"});
  const sub=app.reviews.submit(sToken,a.id);
  app.reviews.callback({reviewId:sub.reviewId,verdict:"approved",reasons:[],summary:"ok"}, app.reviews.sign(sub.reviewId,"approved",[],"ok"));
  return app.catalog.detail(a.id);
}
export function buyAndPay(app, bToken, assetId, key="key-1"){
  const o=app.orders.create(bToken,{assetId},key);
  const sig=app.payments.sign("evt-"+o.id,o.id,o.totalAmount);
  app.payments.webhook({eventId:"evt-"+o.id,orderId:o.id,amount:o.totalAmount},sig);
  return o;
}
