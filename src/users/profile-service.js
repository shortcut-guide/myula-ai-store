import { notFound } from "../common/errors.js";
// API-T03: 公開情報のみ返す。非公開項目（email等）は返さない
export function createProfileService(store, auth){
  return {
    publicProfile(userId){ const u=[...store.tables.users.values()].find(x=>x.publicId===userId); if(!u) throw notFound("ユーザーが見つかりません");
      return { id:u.publicId, displayName:u.displayName, bio:u.profile.bio, iconUrl:u.profile.iconUrl }; },
    myProfile(token){ const u=auth.requireUser(token); return { id:u.publicId, email:u.email, displayName:u.displayName, ...u.profile }; },
    updateMyProfile(token, patch){ const u=auth.requireUser(token);
      if(patch.displayName!==undefined) u.displayName=String(patch.displayName).slice(0,80);
      if(patch.bio!==undefined) u.profile.bio=String(patch.bio);
      if(patch.iconUrl!==undefined) u.profile.iconUrl=patch.iconUrl;
      store.touch(u); return this.myProfile(token); },
    updateSellerProfile(token, patch){ const u=auth.requireUser(token); Object.assign(u.sellerProfile, patch); store.touch(u); return { ...u.sellerProfile }; },
  };
}
