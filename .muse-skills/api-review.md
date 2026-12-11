# api-review — API設計書レビュー Skill（myula-ai-store）

保存先対応：指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/api-review.md` はこのVMに未マウントのため、リポジトリ内 `.muse-skills/api-review.md`（API設計PR #2 のブランチ `docs/api-design`）へ代替保存。

## レビュー対象の特定手順（最短）
1. `list_pull_requests`（all）→ API設計PRは #2（head `docs/api-design`、設計書 `docs/api-design.md`、API-T01〜API-T14）
2. 画面PR #1（`docs/screen-design-ai-store`、SCR-T01〜SCR-T13）、DBブランチ `docs/db-design`（`docs/db-design.md`）を相互参照
3. 既存Skill：`.muse-skills/api-doc.md`（PR #2ブランチ）／`screen-doc.md`（画面ブランチ）／`project-overview.md`（main）
4. PRが無い・空リポジトリの間は再確認を繰り返す。作成直後は PR 0件→数分で main 初期コミット→各設計PRが順に立つため、1回で「無し」と断定しない

## API独自仕様（レビューで確認した正本値：docs/api-design.md §2〜§3）
- ベースパス `/api/v1`（パス方式、破壊的変更は v2 新設＋移行期間）
- 成功 `{data, meta:{requestId}}`／エラー `{error:{code（固定文字列）, message, details[]}, meta:{requestId}}`
- ページネーション `page/limit`、既定20・上限100（超過は丸め）、応答 `total/page/limit/hasNext`、未知の sort・絞り込み値は 400
- 冪等：注文・決済系は `Idempotency-Key` 必須。同キー＋同本文＝初回結果、同キー＋異本文＝409。保持24時間（DEC-04・仮置き）
- 金額は最小単位の整数＋`currency`、日時は ISO 8601 UTC、外部IDは推測困難な文字列
- 状態：アセット draft→in_review→published/rejected（再審査可）→suspended/archived。注文 pending_payment→paid→fulfilled／payment_failed／cancelled／refunded
- REAタイムアウト時は in_review 保持（自動公開・自動差戻し禁止）。REA結果・決済Webhookは署名検証＋再送冪等
- DL署名URLは15分（DEC-07）、発行回数上限は GATE-04 で実値確定

## レビューで見つけた確認ポイント（次回チェックリスト）
- [ ] 無料（0円・DEC-05）アセットの購入フロー：決済を飛ばして paid/fulfilled へ進む分岐が注文・決済タスクに書かれているか
- [ ] 権限外リソースの 403/404 統一：DEC-08 は「原則404」だが API-T11（未購入DL）は 403 と揺れている。実装前に1つに決める
- [ ] ジャンル承認エンドポイントの重複記載：API-T04 と API-T14 の両方に approve/reject。正本を1か所にする
- [ ] submit（審査投入）の冪等キー必須/任意：§2 は「注文・決済系のみ必須」、API-T06 は「冪等キー併用」で表現がずれている
- [ ] 429 の具体値と `Retry-After` の有無、Webhook 受信側の応答コード（再送を誘発する条件）
- [ ] `popular` ソートの定義、検索 `q` の対象項目、存在しない genreId の扱い（400 か空の200か）
- [ ] パスワード要件・メール確認・パスワード再設定の要否（API-T02 に未記載→UNC化候補）
- [ ] レビュー一覧のページネーション、売上（API-T13）の期間指定形式（from/to）
- [ ] TEST-01〜07 と API-T01〜14 の対応表（mattpocock /tdd の振る舞い単位でテストを引けるように）

## Archify レビュー観点（本プロジェクトの図：docs/api-design/archify/）
- 構成図（architecture、部品12・接続15）：認証／カタログ／出品・審査連携／取引・決済連携の4分割はタスク群と対応。REAは審査ジョブ（キュー）経由、決済は Webhook、DLは署名付き、の3点が図で読める
- フロー図（sequence、参加者7・メッセージ15）：出品→REA審査→公開、購入→決済→DL の主線は本文§3・§5と一致、誤接続なし
- 図に無いもの＝指摘対象：ジャンル追加（独立ノードなし）、管理者 API-T14、レビュー API-T12、認証確認ステップ（フロー図）、差戻し→再審査ループ、タイムアウト分岐、無料購入分岐
- 自前で図を作る場合の Archify 実測（v3.3.5）：sequence はメッセージ間隔28px以上、segment境界とメッセージyを重ねない、viewBox は省略すると高さ不足エラーを回避しやすい、参加者ラベル/サブラベルは短く（幅約93px想定）。validate/deliver/check PASS、browser-check は Chromium 不在で skip になり得る

## 未確定（UNC：設計書 UNC-01〜12 と対応）
決済事業者／REA実体・連携方式／ジャンル承認フロー／手数料率／認証方式／通貨・税務／返金／技術スタック／ライセンス種別／検索方式／通報フロー／アセットのバージョン管理。レビューでは勝手に確定せず、仮置き（DEC-01〜08）と実値待ち（GATE-01〜05）を分けて指摘する。

## PR運用
- レビュー投稿先は対象PRのコメントのみ（Issue禁止）。`add_issue_comment` をPR番号に使う。長文HTMLは分割投稿＋連番、投稿後は `pull_request_read` get_comments で読み戻し確認
