# Skill: coding（コーディング工程）— myula-ai-store

## 前提・確認手順（2026-12-11 実測）
- 対象PR: 画面設計 #1（SCR-T01〜T13）／API設計 #2（API-T01〜T14）／画面レビュー #3。DB設計はブランチ `docs/db-design`（DB-T01〜T16、PR未作成時点でも本文取得可）。API/DB/セキュリティの個別レビューPRは未到着＝UNCとして扱い、設計書内のセキュリティ規約（署名検証・冪等・購入者限定DL・監査・存在を漏らさない404）で補完した。
- GitHub MCP取得: `get_file_contents` は本文を resource.text で返す。大きい設計書は /tmp に保存し task 見出しを機械抽出すると速い。
- mattpocock/skills は本リポジトリ未導入。他myulaの `.agents/skills` は参考のみ。要点（/tdd: 振る舞いは observable behavior で検証、RED→GREEN→REFACTOR、テストは直前の学びで作る）を本工程で適用し、ここに記録。

## スタック判断（DEC-C01）
- Node.js 24 / ESM / 外部依存ゼロ。テスト=`node --test tests/*.test.js`（`node --test tests/` はディレクトリ指定で失敗するので glob 必須）。起動=`node src/server.js`。
- DBは PostgreSQL DDL を `db/migrations/000001〜000016` に正本として置き、振る舞いはインメモリストア（`src/db/store.js`）で再現・検証する。

## TDDの学び（次回効くもの）
- RED確認は「モジュール未作成でテストが落ちる」状態から開始し、タスク別テストファイル（api-tXX / scr / db）で 1 振る舞いずつ GREEN にした。
- 学び1: 公開後の価格変更→再審査（DEC-06）は状態遷移表に `published -> in_review` が必要。遷移表はテストで初めて不足が分かる。
- 学び2: 返金テストは「累計が決済額を超える金額」で書く（少額返金は正常な部分返金）。
- 学び3: 冪等は注文・Webhook・審査結果・お気に入り・売上計上の5か所で同じ型（キー/一意制約＋再送は既処理を返す）が効く。
- 学び4: 所有者詳細と公開詳細は契約が衝突する（PR #2 レビュー指摘）。最初から分離する（DEC-C02）。

## プロジェクト独自ヘルパー/規約
- `tests/helpers.js`: `setup()`（出品者/購入者＋トークン）、`publishedAsset()`（出品→アップロード→審査投入→callback承認）、`buyAndPay()`（注文→Webhook署名付き決済）。
- 署名: REA=`reviews.sign(reviewId, verdict)`、決済=`payments.sign(eventId, orderId, amount)`（HMAC-SHA256、開発用秘密は config の仮値のみ）。
- 状態遷移の正本: products draft→in_review→published/rejected、orders pending_payment→paid/payment_failed/cancelled→refunded系。遷移表外は 409 `INVALID_TRANSITION`。
- 変動値・未確定値は `src/config.js` に集約（手数料率0.1仮置き・DL期限15分・冪等24h・審査タイムアウト30分仮置き・アップロード上限仮置き）。

## 検証結果
- `npm test`: 35件 PASS（2026-12-11）。サーバ起動確認: `/api/v1/genres`・`/api/v1/assets` が共通形式で応答。
