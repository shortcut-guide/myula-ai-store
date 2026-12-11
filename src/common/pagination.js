import { badRequest } from "./errors.js";
import { config } from "../config.js";
export const SORTS=["newest","price_asc","price_desc","popular"];
export function paginate(items, {page=1, limit=config.paginationDefault}={}) {
  const p=Math.max(1, Math.trunc(page)||1);
  const l=Math.min(config.paginationMax, Math.max(1, Math.trunc(limit)||config.paginationDefault));
  const total=items.length; const start=(p-1)*l;
  return { items: items.slice(start,start+l), pagination:{ total, page:p, limit:l, hasNext: start+l<total } };
}
export function validateSort(sort){ if(sort && !SORTS.includes(sort)) throw badRequest(`未知のソートです: ${sort}`); return sort ?? "newest"; }
export function sortItems(items, sort, priceOf=(x)=>x.priceAmount, popOf=(x)=>x.popularity??0){
  const a=[...items];
  if(sort==="price_asc") a.sort((x,y)=>priceOf(x)-priceOf(y));
  else if(sort==="price_desc") a.sort((x,y)=>priceOf(y)-priceOf(x));
  else if(sort==="popular") a.sort((x,y)=>popOf(y)-popOf(x));
  else a.sort((x,y)=>new Date(y.createdAt)-new Date(x.createdAt));
  return a;
}
