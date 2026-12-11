// SCR-T13: 文言はここに定数化し、画面側に直書きしない
export const UI_MESSAGES = {
  loading: "読み込み中です",
  emptyAssets: "条件に合うアセットがありません。出品してみませんか？",
  emptyCart: "カートは空です。一覧からアセットを探してください",
  errorGeneric: "通信に失敗しました。再試行してください",
  forbidden: "この操作を行う権限がありません。ログイン状態を確認してください",
  reviewStates: { draft:"下書き", in_review:"解析中", published:"承認", rejected:"却下", needs_review:"要確認", suspended:"停止中", archived:"取下げ" },
  purchaseStates: { unpaid:"未購入", owned:"購入済み" },
};
export const errorMessage=(what)=>`${what}。再試行するか、入力を確認してください`; // 何が起きたか＋次にできること
