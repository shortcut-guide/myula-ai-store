# Skill: code-review（コードレビュー工程）— myula-ai-store

保存先について: 指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/code-review.md` は /mnt 未マウントのため、リポジトリ内 `.muse-skills/code-review.md` で代替（他工程と同じ扱い）。

## レビュー手順（2026-12-11 初回・PR #4 で確立）
- 対象特定: 実装PRの `CODING_COMPLETE` コメントを確認してから開始する。タスク別実装報告コメント（SCR/API/DB-Txx）全件と PR 本文（DEC/UNC）を先に読む。
- コード取得: `pull_request_read method=get_diff` で差分一括取得→ファイル別に復元して読むのが速い。`get_file_contents` は resource.text で返る。
- 検証の再実行: ローカル復元したファイルで `npm test`（glob必須: `node --test tests/*.test.js`）を再実行し、完了通知の件数と一致を確認する（PR #4: 35件 PASS を再確認）。
- 疑わしい点は再現プローブで裏を取る: 小さな Node ESM スクリプトで `createApp()` を直接叩き、想定外の値・境界ケースを実際に通す（下記頻出パターン参照）。「読んで怪しい」だけで🔴にしない。
- 投稿: タスクIDごとに HTML（section/ul/table/code）で PR へ個別コメント。Issue へは投稿禁止。投稿後は get_comments で読み戻し確認。
- 設計・レビュー照合: 画面 PR #1／API PR #2／DB PR #5、各設計レビュー（PR #3 等）、セキュリティ規約（設計書内: 認証・認可／署名検証／購入者限定DL／アップロード検証／入力検証／監査ログ／冪等性／存在を漏らさない404）と実装を突き合わせる。セキュリティ専用レビューPR未到着の場合はその旨を各レビューに明記。

## プロジェクト独自規約（レビュー観点）
- スタック: Node.js 24 / ESM / 外部依存ゼロ。DBは PostgreSQL DDL（`db/migrations/000001〜000016`）が正本、振る舞いはインメモリストア（`src/db/store.js`）で再現する方針（DEC-C01）。→ レビューでは「DDLの制約がアプリ側で再現されているか」を必ず突き合わせる。
- 変動値・未確定値（UNC）は `src/config.js` 集約が規約。コード内直書き（例: DL回数上限5）を見たら指摘。
- 状態遷移は遷移表（assets/orders の TRANSITIONS）が正本。表のない対象（ジャンル等）は状態ガード漏れの温床。
- 文言は `src/ui/messages.js` 定数化、エラー文言は「何が起きたか＋次にできること」の2要素。
- 署名: REA=`reviews.sign(reviewId, verdict)`、決済=`payments.sign(eventId, orderId, amount)`（HMAC-SHA256）。署名対象範囲の不足（本文・provider未含有）を常時確認。
- テストヘルパー: `tests/helpers.js` の `setup()` / `publishedAsset()` / `buyAndPay()`。

## 頻出注意点（PR #4 で実際に見つけたパターン・再発防止）
1. 完了系の検証漏れ: 2段階処理（request→complete 等）は後段にも拡張子・容量・事前申込の照合が必須。`completeUpload` は `evil.exe` が素通り（🔴再現済み）。
2. 想定外の列挙値: verdict/status を許可リストで照合しないと処理が詰まる/壊れる。REA callback の不正 verdict で job=succeeded・商品=in_review 固定・再投入409（🔴再現済み）。genres.decide も任意文字列を状態化。
3. 部分返金の権利剥奪: 部分返金でも全ライセンス revoked（🔴再現済み、1,000円に100円返金で確認）。金額と権利の対応表を仕様化する。
4. 期間で絞らない集計: payouts.createPayout が period を無視し期間外売上を計上（🔴再現済み）。期間・境界は前後1件で試す。
5. 回数制限に時間窓なし: ログイン失敗5回で恒久ロック（正パスワードも429、🔴再現済み）。制限には解除条件（時間窓）をセットで。
6. オープンリダイレクト: `postLoginTarget("//evil.com")` が通過（🔴再現済み）。`/` 始まりだけでなく `//` 始まりを弾く＋許可リスト照合。テストは https 形式だけでは不足。
7. 作成と更新の検証の非対称: update で title 空可（作成時は必須）。検証は作成/更新でそろえる。
8. Object.assign の一括反映: updateSellerProfile が想定外項目も保存。許可項目を名前で列挙して写す。
9. 発行済みトークンの失効連動なし: DLトークンは redeem 時にライセンス有効性を再確認しない。返金後も期限内使用可。
10. 冪等キーの任意化: キー無し注文が素通り（必須と明記するなら 400 で断る）。返金は重複確認を上限確認より先に。
11. 人気順の材料不足: popularity を増やす処理が無く popular ソートが実質無効。並び替えには材料の更新場所まで含める。
12. DDLとアプリの言葉ずれ: products.status の `approved` はアプリ遷移表に無い。public_id に UNIQUE なし（全表）。状態語・制約は一覧表で突き合わせ点検。
13. マジックナンバー残骸: addVersion の `999`。config 集約規約とあわせて指摘。
14. スタブの未明示: admin.reports() が空配列、outbox 配送処理なし。未実装は明示する。
15. HTTP層の薄さ: server.js は6ルートのみ公開、JSON.parse 失敗が500、ボディサイズ無制限。サービス層の完成と HTTP 公開範囲の差を必ず確認。

## 検証コマンド集
- 全体テスト: `npm test`（= `node --test tests/*.test.js`）
- 再現プローブ: `node --input-type=module -e '...'` で `createApp()` を組み立て、register→login→出品→審査→注文→決済の流れを通してから境界ケースを試す（helpers の流れが手本）
- PR読み戻し: `pull_request_read method=get_comments`（page/perPage 指定、30件超に注意）
