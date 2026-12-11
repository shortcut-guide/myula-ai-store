import { randomUUID } from "node:crypto";
import { conflict } from "../common/errors.js";
// DB-T01: 共通基盤。public_id(UUID)・created_at/updated_at・version楽観ロック・監査は追記専用
export function createStore(){
  const tables={ users:new Map(), identities:new Map(), genres:new Map(), products:new Map(),
    versions:new Map(), files:new Map(), productGenres:[], prices:[], reviewJobs:new Map(), reviewResults:new Map(),
    orders:new Map(), orderItems:[], payments:new Map(), refunds:[], licenses:new Map(), downloadTokens:new Map(),
    payouts:new Map(), productReviews:new Map(), favorites:new Set(), auditLogs:[], outbox:[], sessions:new Map() };
  let seq=0;
  return { tables,
    nextId:()=>++seq,
    base:()=>({ publicId: randomUUID(), createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), version:0 }),
    touch(row, expectedVersion){
      if(expectedVersion!==undefined && row.version!==expectedVersion) throw conflict("VERSION_CONFLICT","他の更新と競合しました。再読み込みしてください");
      row.version+=1; row.updatedAt=new Date().toISOString(); return row;
    },
    audit(actorId, action, targetType, targetId, metadata={}){ const row={id:++seq,actorId,action,targetType,targetId,metadata,createdAt:new Date().toISOString()}; tables.auditLogs.push(row); return row; },
    outbox(eventType, aggregateType, aggregateId, payload={}){ const row={id:++seq,eventType,aggregateType,aggregateId,payload,publishedAt:null,createdAt:new Date().toISOString()}; tables.outbox.push(row); return row; },
  };
}
