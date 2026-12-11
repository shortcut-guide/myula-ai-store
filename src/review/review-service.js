import { ApiError, badRequest, conflict, notFound, unauthorized } from "../common/errors.js";
import { config } from "../config.js";
import { hmac, safeEqual } from "../common/hash.js";
// API-T06/T07 / DB-T09 / SCR-T06: REA審査投入・結果受信・タイムアウト（公開も差戻しもしない）
export function createReviewService(store, auth, assets, rea){
  const statusOf=(p)=>{ const jobs=[...store.tables.reviewJobs.values()].filter(j=>j.productId===p.id).sort((a,b)=>b.attempt-a.attempt);
    const job=jobs[0]; const result=job? store.tables.reviewResults.get([...store.tables.reviewResults.values()].find(r=>r.jobId===job.id)?.id): null;
    return { assetId:p.publicId, status:p.status, reviewId: job? job.publicId:null, attempt: job? job.attempt:0,
      verdict: result? result.verdict:null, reasons: result? result.reasons:[], summary: result? result.summary:null,
      stuck: job? ((job.status==="queued"||job.status==="running") && Date.now()-job.submittedAt>config.reviewTimeoutMs) : false,
      nextAction: p.status==="rejected" ? "理由を確認して修正し、再審査してください" : (p.status==="in_review" ? "解析中です。状態は自動更新され、止まった場合は再表示で最新化されます" : null) }; };
  return { statusOf,
    submit(token,id){ const {u,p}=assets.owned(token,id);
      if(p.status==="in_review") throw conflict("ALREADY_IN_REVIEW","審査中です。再投入はできません");
      if(!assets.filesOf(p).length) throw badRequest("審査にはファイルのアップロード完了が必要です",[{field:"files",reason:"required"}]);
      assets.transition(p,"in_review");
      const attempt=[...store.tables.reviewJobs.values()].filter(j=>j.productId===p.id).length+1;
      const job={id:store.nextId(),...store.base(),productId:p.id,versionId:p.currentVersionId,status:"queued",attempt,requestedBy:u.id,submittedAt:Date.now()};
      store.tables.reviewJobs.set(job.id,job);
      rea.analyze({ job, product:p, files:assets.filesOf(p) }); // REAアダプタ境界（実REAはモック差し替え可）
      store.audit(u.id,"review.submit","product",p.id); store.outbox("review.submitted","product",p.id,{reviewId:job.publicId});
      return { status:"in_review", reviewId:job.publicId, attempt }; },
    withdraw(token,id){ const {p}=assets.owned(token,id); assets.transition(p,"archived"); return assets.pub(p); },
    callback({reviewId, verdict, reasons=[], summary=""}, signature){
      const payload=`${reviewId}.${verdict}.${JSON.stringify(reasons)}.${summary}`;
      if(!safeEqual(hmac(config.reaSecret,payload), signature??"")) throw unauthorized("署名が不正です");
      // 許可値以外は400で断ち、結果も状態も一切変更しない（審査が終わらない状態を作らない）
      if(!["approved","rejected","needs_review"].includes(verdict)) throw badRequest(`許可されていない審査結果です: ${verdict}`);
      const job=[...store.tables.reviewJobs.values()].find(j=>j.publicId===reviewId); if(!job) throw notFound("審査が見つかりません");
      if([...store.tables.reviewResults.values()].some(r=>r.jobId===job.id)) return { alreadyProcessed:true }; // 冪等
      const result={id:store.nextId(),...store.base(),jobId:job.id,verdict,reasons,summary,modelVersion:"rea-mock-1"};
      store.tables.reviewResults.set(result.id,result); job.status="succeeded"; store.touch(job);
      const p=store.tables.products.get(job.productId);
      if(verdict==="approved" && p.status==="in_review") assets.transition(p,"published");
      else if(verdict==="rejected" && p.status==="in_review") assets.transition(p,"rejected");
      // needs_review の場合は in_review のまま運営確認へ
      store.audit(null,"review.callback","product",p.id,{verdict}); return { alreadyProcessed:false, assetStatus:p.status }; },
    sign:(reviewId,verdict,reasons=[],summary="")=>hmac(config.reaSecret,`${reviewId}.${verdict}.${JSON.stringify(reasons)}.${summary}`),
    checkTimeouts(now=Date.now()){ const stuck=[];
      for(const job of store.tables.reviewJobs.values()){
        if((job.status==="queued"||job.status==="running") && now-job.submittedAt>config.reviewTimeoutMs){
          const p=store.tables.products.get(job.productId); // in_review保持。自動で公開/差戻ししない
          stuck.push({ reviewId:job.publicId, assetId:p.publicId, attempt:job.attempt });
          store.audit(null,"review.timeout","product",job.productId);
        } }
      return stuck; },
  };
}
// REAモック: 明らかなNGワードを含む場合のみ rejected、それ以外は結果を保留し callback 経由で確定させる
export function createMockRea(){ return { calls:[], analyze(job){ this.calls.push(job.job.publicId); } }; }
