import { badRequest, conflict, notFound } from "../common/errors.js";
import { config } from "../config.js";
import { sha256 } from "../common/hash.js";
// API-T05 / DB-T05〜T08: 出品CRUD・版・ファイル・価格履歴・ジャンル紐付け
const TRANSITIONS={ draft:["in_review","archived"], in_review:["published","rejected"], rejected:["in_review","archived"], published:["suspended","archived","in_review"], suspended:["published","archived"], archived:[] };
export function createAssetService(store, auth, genres){
  const pendingUploads=new Map(); // storageKey -> {productId, fileName, sizeBytes}（requestUploadで発行した申し込み）
  const pub=(p)=>{ const price=store.tables.prices.find(r=>r.productId===p.id && !r.effectiveTo);
    return { id:p.publicId, sellerId:p.sellerPublicId, title:p.title, description:p.description, status:p.status,
      priceAmount: price? Number(price.amount): null, currency:"JPY", genreIds: store.tables.productGenres.filter(r=>r.productId===p.id).map(r=>r.genrePublicId),
      popularity:p.popularity??0, createdAt:p.createdAt }; };
  const owned=(token, publicId)=>{ const u=auth.requireUser(token);
    const p=[...store.tables.products.values()].find(x=>x.publicId===publicId);
    if(!p || p.sellerId!==u.id) throw notFound("アセットが見つかりません"); return {u,p}; };
  return { pub, owned,
    transition(p, to){ if(!TRANSITIONS[p.status]?.includes(to)) throw conflict("INVALID_TRANSITION",`状態遷移 ${p.status} -> ${to} は許可されていません`); p.status=to; store.touch(p); },
    create(token,{title,description="",priceAmount,genreIds=[]}){
      const u=auth.requireUser(token);
      if(!title?.trim()) throw badRequest("タイトルが必要です");
      if(!Number.isInteger(priceAmount)||priceAmount<0) throw badRequest("価格は0以上の整数です");
      for(const gid of genreIds) if(!genres.findApproved(gid)) throw badRequest(`未承認または存在しないジャンルです: ${gid}`);
      const p={id:store.nextId(),...store.base(),sellerId:u.id,sellerPublicId:u.publicId,title:title.trim(),description,status:"draft",currentVersionId:null,popularity:0};
      store.tables.products.set(p.id,p);
      const v={id:store.nextId(),...store.base(),productId:p.id,versionNo:1,changelog:"initial"};
      store.tables.versions.set(v.id,v); p.currentVersionId=v.id;
      store.tables.prices.push({id:store.nextId(),productId:p.id,amount:priceAmount,currency:"JPY",effectiveFrom:new Date().toISOString(),effectiveTo:null});
      genreIds.forEach((gid,i)=>store.tables.productGenres.push({productId:p.id,genrePublicId:gid,isPrimary:i===0}));
      store.audit(u.id,"asset.create","product",p.id); return pub(p);
    },
    listMine(token){ const u=auth.requireUser(token); return [...store.tables.products.values()].filter(p=>p.sellerId===u.id).map(pub); },
    getOwner(token, id){ return pub(this.owned(token,id).p); },
    update(token,id,patch){ const {p}=this.owned(token,id);
      if(patch.title!==undefined){ if(!String(patch.title).trim()) throw badRequest("タイトルが必要です"); p.title=String(patch.title).trim(); }
      if(patch.description!==undefined) p.description=String(patch.description);
      if(patch.priceAmount!==undefined){ if(!Number.isInteger(patch.priceAmount)||patch.priceAmount<0) throw badRequest("価格は0以上の整数です");
        const cur=store.tables.prices.find(r=>r.productId===p.id&&!r.effectiveTo); if(cur) cur.effectiveTo=new Date().toISOString();
        store.tables.prices.push({id:store.nextId(),productId:p.id,amount:patch.priceAmount,currency:"JPY",effectiveFrom:new Date().toISOString(),effectiveTo:null});
        if(p.status==="published") this.transition(p,"in_review"); // DEC-06: 公開後の価格変更は再審査
      }
      store.touch(p); return pub(p); },
    remove(token,id){ const {p}=this.owned(token,id); if(p.status!=="draft") throw conflict("ONLY_DRAFT_DELETABLE","削除できるのは下書きのみです"); store.tables.products.delete(p.id); },
    addVersion(token,id){ const {p}=this.owned(token,id);
      const no=Math.max(0,...[...store.tables.versions.values()].filter(v=>v.productId===p.id).map(v=>v.versionNo))+1;
      const v={id:store.nextId(),...store.base(),productId:p.id,versionNo:no,changelog:""};
      store.tables.versions.set(v.id,v); p.currentVersionId=v.id; return {versionNo:no}; },
    setPrimaryGenre(token,id,genrePublicId){ const {p}=this.owned(token,id);
      const rows=store.tables.productGenres.filter(r=>r.productId===p.id);
      if(rows.some(r=>r.isPrimary && r.genrePublicId!==genrePublicId)) throw conflict("PRIMARY_GENRE_EXISTS","主ジャンルは1つまでです");
      const row=rows.find(r=>r.genrePublicId===genrePublicId); if(!row) throw badRequest("紐付いていないジャンルです"); row.isPrimary=true; return pub(p); },
    requestUpload(token,id,{fileName,sizeBytes}){ const {p}=this.owned(token,id);
      const ext="."+(String(fileName??"").split(".").pop()??"").toLowerCase();
      if(!config.uploadAllowedExt.includes(ext)) throw badRequest(`許可されていない拡張子です: ${ext}`);
      if(!(sizeBytes>0)||sizeBytes>config.uploadMaxBytes) throw badRequest("ファイル容量が上限を超えています");
      const storageKey=`uploads/${p.publicId}/${Date.now()}-${fileName}`;
      pendingUploads.set(storageKey,{productId:p.id, fileName:String(fileName), sizeBytes});
      return { uploadUrl:`mock-signed://upload/${storageKey}`, storageKey, expiresAt:new Date(Date.now()+15*60*1000).toISOString() };
    },
    completeUpload(token,id,{storageKey,fileName,content,sizeBytes,declaredSha256,sha256:declaredShaAlias}){ const {p}=this.owned(token,id);
      // 完了登録でも申し込み時と同じ検証を繰り返す（弱い方の口を作らない）
      const ext="."+(String(fileName??"").split(".").pop()??"").toLowerCase();
      if(!config.uploadAllowedExt.includes(ext)) throw badRequest(`許可されていない拡張子です: ${ext}`);
      const data=String(content??"");
      const actualSize=Buffer.byteLength(data);
      if(!(actualSize>0)||actualSize>config.uploadMaxBytes) throw badRequest("ファイル容量が上限を超えています");
      // 申告値があれば実物と照合する（申告だけを信じて登録しない）
      if(sizeBytes!==undefined && Number(sizeBytes)!==actualSize) throw badRequest("申告されたファイル容量が実物と一致しません");
      const actualSha=sha256(data); const declared=declaredSha256??declaredShaAlias;
      if(declared!==undefined && declared!==null && String(declared)!==actualSha) throw badRequest("申告されたファイルの指紋（SHA-256）が実物と一致しません");
      // 申し込みで発行したキーなら、申し込んだ内容（商品・ファイル名・容量）と一致しなければならない
      const pending=pendingUploads.get(storageKey);
      if(pending && (pending.productId!==p.id || pending.fileName!==String(fileName) || Number(pending.sizeBytes)!==actualSize))
        throw badRequest("アップロード申し込みの内容と完了登録の内容が一致しません");
      if([...store.tables.files.values()].some(f=>f.storageKey===storageKey)) throw conflict("STORAGE_KEY_TAKEN","同じ保管キーは再登録できません");
      const f={id:store.nextId(),...store.base(),versionId:p.currentVersionId,storageKey,fileName,sha256:actualSha,sizeBytes:actualSize,declaredSha256:declared??null};
      store.tables.files.set(f.id,f); pendingUploads.delete(storageKey);
      return { fileId:f.publicId, sha256:f.sha256, sizeBytes:f.sizeBytes }; },
    filesOf(p){ return [...store.tables.files.values()].filter(f=>f.versionId===p.currentVersionId); },
    currentPrice(p){ const r=store.tables.prices.find(r=>r.productId===p.id&&!r.effectiveTo); return r?Number(r.amount):0; },
  };
}
