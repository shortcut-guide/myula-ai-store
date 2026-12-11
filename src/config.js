// 設定値の正本。未確定事項（UNC）はここに集約し、画面/APIへ決め打ちしない。
export const config = {
  platformFeeRate: 0.1, // UNC: 手数料率は未確定。計算時に注文へスナップショットする
  currency: "JPY",
  downloadUrlTtlMs: 15*60*1000, // DEC-07: 15分
  idempotencyTtlMs: 24*60*60*1000, // DEC-04: 24時間
  reviewTimeoutMs: 30*60*1000, // GATE-03仮置き: 超過は in_review 保持＋要確認
  reviewMaxAttempts: 3,
  uploadMaxBytes: 100*1024*1024, // GATE-02仮置き
  uploadAllowedExt: [".zip",".json",".md",".txt",".png"],
  paginationDefault: 20, paginationMax: 100,
  reaSecret: "dev-only-rea-secret", paymentSecret: "dev-only-payment-secret",
  loginMaxAttempts: 5, // API-T02: 失敗回数の上限（窓とセットで使う）
  loginAttemptWindowMs: 15*60*1000, // API-T02: この時間が過ぎたら失敗回数を数え直す（恒久ロックにしない）
  sessionTtlMs: 24*60*60*1000, // API-T02: セッション有効期限
};
