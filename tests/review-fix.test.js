import {test} from "node:test"; import assert from "node:assert/strict";
import {setup, publishedAsset, buyAndPay} from "./helpers.js";
import {postLoginTarget} from "../src/ui/guard.js";
import {sha256} from "../src/common/hash.js";

// G1 SCR-T05/API-T05: completeUploadでも拡張子・容量・申告照合を行う
test("FIX-G1 completeUpload: 不正拡張子evil.exeは400で登録されない",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"x",priceAmount:100});
  assert.throws(()=>app.assets.completeUpload(sToken,a.id,{storageKey:"bad1",fileName:"evil.exe",content:"x"}),e=>e.status===400);
  assert.equal(app.assets.filesOf(app.assets.owned(sToken,a.id).p).length,0); });
test("FIX-G1 completeUpload: 申告size/sha256が実物と違えば400・一致すれば登録可",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"x",priceAmount:100});
  assert.throws(()=>app.assets.completeUpload(sToken,a.id,{storageKey:"bad2",fileName:"a.zip",content:"hello",sizeBytes:999}),e=>e.status===400);
  assert.throws(()=>app.assets.completeUpload(sToken,a.id,{storageKey:"bad3",fileName:"a.zip",content:"hello",declaredSha256:"0".repeat(64)}),e=>e.status===400);
  const ok=app.assets.completeUpload(sToken,a.id,{storageKey:"good1",fileName:"a.zip",content:"hello",sizeBytes:5,declaredSha256:sha256("hello")});
  assert.equal(ok.sizeBytes,5); });
test("FIX-G1 completeUpload: requestUploadで発行したキーとファイル名/容量が違えば400",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"x",priceAmount:100});
  const up=app.assets.requestUpload(sToken,a.id,{fileName:"pack.zip",sizeBytes:5});
  assert.throws(()=>app.assets.completeUpload(sToken,a.id,{storageKey:up.storageKey,fileName:"other.zip",content:"hello"}),e=>e.status===400);
  assert.throws(()=>app.assets.completeUpload(sToken,a.id,{storageKey:up.storageKey,fileName:"pack.zip",content:"hello world"}),e=>e.status===400);
  assert.ok(app.assets.completeUpload(sToken,a.id,{storageKey:up.storageKey,fileName:"pack.zip",content:"hello"}).fileId); });
test("FIX-G1 API-T05 updateでタイトルを空にできない",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"x",priceAmount:100});
  assert.throws(()=>app.assets.update(sToken,a.id,{title:"  "}),e=>e.status===400); });

// G2 SCR-T07/API-T10: 部分返金では権利を剥奪しない。全額返金でのみ剥奪。返金再送は上限判定より先に冪等判定
test("FIX-G2 部分返金ではライセンスactive維持・全額返金でrevoked",()=>{ const {app,sToken,bToken}=setup(); const a=publishedAsset(app,sToken,1000); const o=buyAndPay(app,bToken,a.id,"fix-g2");
  const r1=app.payments.refund({orderId:o.id,amount:100,providerRefundId:"fr1"}); assert.equal(r1.orderStatus,"partially_refunded");
  assert.equal(app.downloads.listPurchases(bToken)[0].status,"active");
  const r2=app.payments.refund({orderId:o.id,amount:900,providerRefundId:"fr2"}); assert.equal(r2.orderStatus,"refunded");
  assert.equal(app.downloads.listPurchases(bToken)[0].status,"revoked"); });
test("FIX-G2 返金再送は冪等を先に判定し上限エラーにならない",()=>{ const {app,sToken,bToken}=setup(); const a=publishedAsset(app,sToken,1000); const o=buyAndPay(app,bToken,a.id,"fix-g2b");
  app.payments.refund({orderId:o.id,amount:1000,providerRefundId:"fr-full"});
  assert.equal(app.payments.refund({orderId:o.id,amount:1000,providerRefundId:"fr-full"}).alreadyProcessed,true); });
test("FIX-G2 2回の部分返金がどちらも受理される",()=>{ const {app,sToken,bToken}=setup(); const a=publishedAsset(app,sToken,1000); const o=buyAndPay(app,bToken,a.id,"fix-g2c");
  assert.equal(app.payments.refund({orderId:o.id,amount:100,providerRefundId:"p1"}).orderStatus,"partially_refunded");
  assert.equal(app.payments.refund({orderId:o.id,amount:100,providerRefundId:"p2"}).orderStatus,"partially_refunded"); });

// G3 SCR-T11: オープンリダイレクト防止
test("FIX-G3 postLoginTarget: 外部・プロトコル相対・バックスラッシュ・許可外は '/'、許可画面は通す",()=>{
  for(const bad of ["//evil.com","/\\evil.com","https://evil.com","javascript:alert(1)","/unknown-path","",null,undefined]) assert.equal(postLoginTarget(bad),"/",String(bad));
  assert.equal(postLoginTarget("/mypage"),"/mypage"); assert.equal(postLoginTarget("/sell/new"),"/sell/new"); assert.equal(postLoginTarget("/assets"),"/assets"); assert.equal(postLoginTarget("/"),"/"); });

// G4 API-T02: ロックは時間窓で解除される／セッション期限／メール形式
test("FIX-G4 ログイン失敗ロックは窓経過後に正しい認証で解除される",()=>{ const {app}=setup();
  const realNow=Date.now; let now=realNow(); Date.now=()=>now;
  try{ for(let i=0;i<5;i++) assert.throws(()=>app.auth.login({email:"buyer@example.com",password:"wrongpass"}),e=>e.status===401);
    assert.throws(()=>app.auth.login({email:"buyer@example.com",password:"password123"}),e=>e.status===429);
    now+=16*60*1000; // 15分の窓を過ぎる
    assert.ok(app.auth.login({email:"buyer@example.com",password:"password123"}).token);
  } finally{ Date.now=realNow; } });
test("FIX-G4 セッションは期限切れで401・メール形式不正は登録400",()=>{ const {app,bToken}=setup();
  const realNow=Date.now; let now=realNow(); Date.now=()=>now;
  try{ now+=25*60*60*1000; assert.throws(()=>app.auth.me(bToken),e=>e.status===401); } finally{ Date.now=realNow; }
  assert.throws(()=>app.auth.register({email:"not-an-email",password:"password123",displayName:"x"}),e=>e.status===400); });

// G5 API-T07/SCR-T06: verdict許可値以外は400で状態変更しない
test("FIX-G5 不正verdict bananaは400・審査中を維持し、その後正規callbackが受理される",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"t",priceAmount:100});
  app.assets.completeUpload(sToken,a.id,{storageKey:"fix-g5",fileName:"a.zip",content:"x"}); const sub=app.reviews.submit(sToken,a.id);
  assert.throws(()=>app.reviews.callback({reviewId:sub.reviewId,verdict:"banana"},app.reviews.sign(sub.reviewId,"banana")),e=>e.status===400);
  assert.equal(app.reviews.statusOf(app.assets.owned(sToken,a.id).p).status,"in_review");
  assert.equal(app.reviews.callback({reviewId:sub.reviewId,verdict:"approved"},app.reviews.sign(sub.reviewId,"approved")).assetStatus,"published"); });
test("FIX-G5 署名は理由・要約の改変を検出する",()=>{ const {app,sToken}=setup(); const a=app.assets.create(sToken,{title:"t",priceAmount:100});
  app.assets.completeUpload(sToken,a.id,{storageKey:"fix-g5b",fileName:"a.zip",content:"x"}); const sub=app.reviews.submit(sToken,a.id);
  const sig=app.reviews.sign(sub.reviewId,"rejected",["original"],"summary");
  assert.throws(()=>app.reviews.callback({reviewId:sub.reviewId,verdict:"rejected",reasons:["tampered"],summary:"summary"},sig),e=>e.status===401); });

// G6 API-T13/DB-T13: payoutは期間内の売上だけ・期間前後不正は400
test("FIX-G6 createPayoutは期間外の売上を含まない・期間内は含む",()=>{ const {app,sToken,bToken}=setup(); const a=publishedAsset(app,sToken,2000); buyAndPay(app,bToken,a.id,"fix-g6");
  const jan=app.sales.createPayout(sToken,{periodStart:"2026-01-01",periodEnd:"2026-01-31"}); assert.equal(jan.grossAmount,0); assert.equal(jan.payoutAmount,0);
  const now=new Date(); const ymd=(d)=>d.toISOString().slice(0,10); const start=ymd(new Date(now.getFullYear(),now.getMonth(),1)); const end=ymd(new Date(now.getFullYear(),now.getMonth()+1,0));
  const cur=app.sales.createPayout(sToken,{periodStart:start,periodEnd:end}); assert.equal(cur.grossAmount,2000); assert.equal(cur.check,true); });
test("FIX-G6 createPayoutは開始>終了を400で拒否する",()=>{ const {app,sToken}=setup();
  assert.throws(()=>app.sales.createPayout(sToken,{periodStart:"2026-02-01",periodEnd:"2026-01-01"}),e=>e.status===400); });
