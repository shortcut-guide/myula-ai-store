import { conflict } from "../common/errors.js";
// SCR-T08: カート（条件付き導入）。非公開・価格変更は購入前に警告し決済させない
export function createCart(catalog, assets, store){
  const items=new Map();
  return {
    add(assetId){ const d=catalog.detail(assetId); items.set(assetId,{assetId, priceAtAdd:d.priceAmount}); return this.list(); },
    remove(assetId){ items.delete(assetId); return this.list(); },
    list(){ return [...items.values()]; },
    total(){ return [...items.values()].reduce((s,i)=>s+i.priceAtAdd,0); },
    warnings(){ const w=[]; for(const i of items.values()){ const p=[...store.tables.products.values()].find(x=>x.publicId===i.assetId);
        if(!p||p.status!=="published") w.push({assetId:i.assetId, type:"UNPUBLISHED"});
        else if(assets.currentPrice(p)!==i.priceAtAdd) w.push({assetId:i.assetId, type:"PRICE_CHANGED", priceAtAdd:i.priceAtAdd, currentPrice:assets.currentPrice(p)}); } return w; },
    assertCheckoutable(){ const w=this.warnings(); if(w.length) throw conflict("CART_STALE","カート内容が変わっています。確認してから購入してください"); },
  };
}
