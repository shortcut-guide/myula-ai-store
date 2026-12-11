import { conflict } from "./errors.js";
import { sha256 } from "./hash.js";
import { config } from "../config.js";
// DB-T15/API-T01: actor+key UNIQUE、request_hash照合、24h保持
export class IdempotencyStore {
  constructor(now=()=>Date.now()){ this.map=new Map(); this.now=now; }
  execute(actorId, key, body, fn){
    if(!key) return fn();
    const id=`${actorId}:${key}`; const hash=sha256(JSON.stringify(body??null));
    const prev=this.map.get(id);
    if(prev && prev.expiresAt>this.now()){
      if(prev.requestHash!==hash) throw conflict("IDEMPOTENCY_KEY_REUSED","同じ冪等キーで異なる内容は送れません");
      return prev.response;
    }
    const response=fn();
    this.map.set(id,{requestHash:hash,response,expiresAt:this.now()+config.idempotencyTtlMs});
    return response;
  }
}
