// SCR-T11 / API共通: 認証ガード。未認証はログインへ＋復帰先保持、権限不足は403理由表示
export function guardDecision({user, requiresAdmin=false, returnTo="/"}={}){
  if(!user) return { action:"redirect", to:`/login?returnTo=${encodeURIComponent(returnTo)}`, reason:"ログインが必要です" };
  if(requiresAdmin && user.role!=="admin") return { action:"forbidden", status:403, reason:"運営権限が必要です" };
  return { action:"allow" };
}
export const postLoginTarget=(returnTo)=> returnTo && returnTo.startsWith("/") ? returnTo : "/";
