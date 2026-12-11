import { badRequest, conflict, notFound } from "../common/errors.js";
// API-T04 / DB-T04 / SCR-T03: ユーザー追加ジャンル。承認済みのみ公開、slug正規化一意
export const slugify=(name)=>String(name).trim().toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g,"-").replace(/^-+|-+$/g,"");
export function createGenreService(store, auth){
  const pub=(g)=>({ id:g.publicId, name:g.name, slug:g.slug, status:g.status, description:g.description });
  return { pub,
    listPublic(){ return [...store.tables.genres.values()].filter(g=>g.status==="approved").map(pub); },
    propose(token,{name,description=""}){
      const u=auth.requireUser(token);
      if(!name?.trim()) throw badRequest("ジャンル名が必要です");
      const slug=slugify(name);
      if([...store.tables.genres.values()].some(g=>g.slug===slug)) throw conflict("GENRE_DUPLICATE","同名ジャンルが既にあります");
      const g={id:store.nextId(),...store.base(),name:name.trim(),slug,description,status:"pending",createdBy:u.id};
      store.tables.genres.set(g.id,g); store.audit(u.id,"genre.propose","genre",g.id); return pub(g);
    },
    myProposals(token){ const u=auth.requireUser(token); return [...store.tables.genres.values()].filter(g=>g.createdBy===u.id).map(pub); },
    decide(adminToken, publicId, verdict){ const admin=auth.requireAdmin(adminToken);
      const g=[...store.tables.genres.values()].find(x=>x.publicId===publicId); if(!g) throw notFound("ジャンル申請が見つかりません");
      g.status=verdict; store.touch(g); store.audit(admin.id,`genre.${verdict}`,"genre",g.id); return pub(g); },
    findApproved(publicId){ return [...store.tables.genres.values()].find(g=>g.publicId===publicId && g.status==="approved"); },
  };
}
