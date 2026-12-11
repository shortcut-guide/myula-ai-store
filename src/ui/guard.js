// SCR-T11 / API共通: 認証ガード。未認証はログインへ＋復帰先保持、権限不足は403理由表示
export function guardDecision({user, requiresAdmin=false, returnTo="/"}={}){
  if(!user) return { action:"redirect", to:`/login?returnTo=${encodeURIComponent(returnTo)}`, reason:"ログインが必要です" };
  if(requiresAdmin && user.role!=="admin") return { action:"forbidden", status:403, reason:"運営権限が必要です" };
  return { action:"allow" };
}
// 復帰先として許可する画面の一覧。ここに無いパス・外部URLはすべてトップへ戻す（オープンリダイレクト防止）
const ALLOWED_RETURN_PATHS=new Set(["/","/assets","/genres","/login","/register","/sell/new","/mypage","/library","/admin/reviews"]);
const ALLOWED_RETURN_PREFIXES=["/assets/","/mypage/","/sell/","/admin/"];
export function postLoginTarget(returnTo){
  if(typeof returnTo!=="string" || !returnTo) return "/";
  // 先頭が "/" でも "//"（プロトコル相対）や "/\" は外部へ飛ぶため拒否。バックスラッシュ・スキーム・制御文字も拒否
  if(!returnTo.startsWith("/") || returnTo.startsWith("//") || returnTo.startsWith("/\\")) return "/";
  if(returnTo.includes("\\") || returnTo.includes("://") || /[\u0000-\u001f\u007f]/.test(returnTo)) return "/";
  const path=returnTo.split(/[?#]/)[0];
  if(ALLOWED_RETURN_PATHS.has(path) || ALLOWED_RETURN_PREFIXES.some(p=>path.startsWith(p))) return returnTo;
  return "/";
}
