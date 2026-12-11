// SCR-T01: 共通ナビ。未ログインはログイン導線、権限不足メニューは非表示
export function navItems(user){
  const base=[{label:"トップ",href:"/"},{label:"アセット一覧",href:"/assets"},{label:"ジャンル",href:"/genres"}];
  if(!user) return [...base,{label:"ログイン",href:"/login"},{label:"登録",href:"/register"}];
  const items=[...base,{label:"出品",href:"/sell/new"},{label:"マイページ",href:"/mypage"},{label:"購入済み",href:"/library"}];
  if(user.role==="admin") items.push({label:"運営審査",href:"/admin/reviews"});
  return items;
}
export const Header=(user)=>`<header>${navItems(user).map(i=>`<a href="${i.href}">${i.label}</a>`).join("")}</header>`;
export const Footer=()=>`<footer>myula-ai-store</footer>`;
