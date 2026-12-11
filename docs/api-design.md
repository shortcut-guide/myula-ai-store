# API設計書 — myula-ai-store

## 0. 要否判断

- **判断：API設計書は「必要」**
- 理由：新規マーケットプレイス構築であり、APIエンドポイントの新設が全面的に含まれるため。認証、出品CRUD、ジャンル追加、REA審査連携、検索／一覧、購入／決済、ダウンロード／ライセンス、レビュー等はいずれも新規の入出力・契約定義が必要。見た目や文言のみの変更ではない。

## 1. 前提・要件

- AIアセット（AIで時間短縮できる部品：プロンプト／ワークフロー／テンプレート等）の販売ストア
- ユーザーが自由に売買できるプラットフォーム（誰でも出品者にも購入者にもなれる）
- 審査制：出品は REA による自動解析で審査し、合格したものだけ公開する
- ジャンルは固定ではなく、ユーザーが追加を決められる
- `/grill-with-docs`・`/to-prd`・`/to-issues` の成果物はリポジトリ内に存在しない。要件は上記提示文のみが正本。未確定事項は UNC に切り分け、勝手に確定しない
- 画面設計：作業開始時点で画面設計PRは未作成（PR 0件）。画面タスクID（SCR-Txx）が判明したら、本書のエンドポイントと画面を相互参照して整合させる（GATE-01）

## 2. 共通規約（全タスク共通）

| 項目 | 規約 |
|---|---|
| ベースパス | `/api/v1`（バージョニングはパス方式。破壊的変更は `/api/v2` を新設し v1 は移行期間を置く） |
| 形式 | JSON（UTF-8）。ファイル実体だけは署名付きURLで直接ダウンロード |
| 成功レスポンス | `{ "data": <本体>, "meta": { "requestId": "..." } }`、一覧は `meta.pagination` を追加 |
| エラーレスポンス | `{ "error": { "code": "ASSET_NOT_FOUND", "message": "（人向け文言）", "details": [ { "field": "...", "reason": "..." } ] }, "meta": { "requestId": "..." } }`。`code` は機械可読な固定文字列で、文言に依存させない |
| 認証 | 原則必須。方式は UNC-05（セッションCookie／Bearerトークン）。未認証 401、権限不足 403 |
| ページネーション | `?page=1&limit=20`。`limit` 既定20・上限100（超過は上限に丸める）。応答に `total / page / limit / hasNext` |
| ソート・絞り込み | `sort=newest|price_asc|price_desc|popular`、絞り込みはクエリ引数。未知の値は 400 |
| 冪等 | 注文作成・決済系は `Idempotency-Key` ヘッダ必須。同じキー＋同じ本文は初回結果を返す。同じキー＋異なる本文は 409 |
| 日時・金額 | 日時は ISO 8601 UTC。金額は最小通貨単位の整数＋`currency`（JPY想定、UNC-06） |
| ID | 外部公開IDは推測困難な文字列ID。連番は外部に出さない |

主なステータスコード：200 成功／201 作成／202 審査投入など非同期受付／400 バリデーション／401 未認証／403 権限なし・状態不許可／404 不存在（他人の下書き等は存在を漏らさず404）／409 状態競合・二重購入・冪等キー競合／422 審査差戻し等の業務エラー（要DEC-03）／429 レート制限／500 内部エラー／503 REA・決済など外部依存の一時障害

## 3. 状態遷移（要点）

- アセット：`draft`（下書き）→ `in_review`（審査中）→ `published`（公開）／ `rejected`（差戻し、理由コード付き）→ 修正して再審査可。`published` → `suspended`（管理者停止）／ `archived`（出品者による取下げ）
- 注文：`pending_payment` → `paid` → `fulfilled`（ライセンス発行済み）／ `payment_failed` ／ `cancelled` ／ `refunded`（返金フローは UNC-07）
- REA審査がタイムアウトした場合、アセットは `in_review` のまま保持し、自動で公開も差戻しもしない。再投入は API-T07 の手順で行う

## 4. 図解（Archify）

- API構成図：`docs/api-design/archify/api-architecture.html`（生成元JSON：`api-architecture.json`）
- 主要フロー図（出品→REA審査→公開／購入→決済→ダウンロード）：`docs/api-design/archify/api-flow.html`（生成元JSON：`api-flow.json`）
- 生成：Archify v3.3.5 `finalize`、validate／deliver／check は両図とも PASS。browser-check は実行環境の Chromium ポリシー制約で未実施（Skill記録参照）

## 5. 実装タスク一覧

対象ファイルは「1機能1ファイル」方針の想定パス。技術スタック未定のため言語非依存の構成案とし、確定は UNC-08。

### API-T01 共通基盤（エラー形式・ページネーション・冪等・認証ミドルウェア土台）
- エンドポイント・責務：全エンドポイント共通。ルーティング登録、共通レスポンス／エラー整形、リクエストID採番、レート制限
- 対象ファイル：`api/common/response.*`、`api/common/errors.*`、`api/common/pagination.*`、`api/common/idempotency.*`、`api/middleware/auth.*`（土台のみ）
- 入出力・例外：§2の共通規約そのもの。冪等キーの保存期間は24時間想定（DEC-04）。未知ルートは 404 `ROUTE_NOT_FOUND`
- 完了条件：共通形式で成功／エラーを返すテストが通る／ページネーション上限100が効く／同一冪等キー再送で二重処理が起きない

### API-T02 認証・セッション
- エンドポイント：`POST /api/v1/auth/register`、`POST /api/v1/auth/login`、`POST /api/v1/auth/logout`、`POST /api/v1/auth/refresh`（方式次第）、`GET /api/v1/auth/me`
- 対象ファイル：`api/auth/register.*`、`api/auth/login.*`、`api/auth/session.*`、`api/auth/me.*`
- 入出力：登録＝メール＋パスワード＋表示名 → 201 ユーザー要約。ログイン失敗は理由を漏らさず 401 `INVALID_CREDENTIALS`。パスワードはハッシュ保存のみ、平文を返さない・記録しない
- 例外：メール重複 409 `EMAIL_TAKEN`。ログイン試行のレート制限 429
- 完了条件：登録→ログイン→me取得→ログアウトの一連が通る／未認証で保護APIが401になる

### API-T03 ユーザープロフィール・出品者情報
- エンドポイント：`GET /api/v1/users/{userId}`（公開情報のみ）、`GET|PATCH /api/v1/me/profile`、`GET|PATCH /api/v1/me/seller-profile`（振込先等は決済事業者確定後＝UNC-01）
- 対象ファイル：`api/users/public-profile.*`、`api/me/profile.*`、`api/me/seller-profile.*`
- 入出力：更新は部分更新（PATCH）。表示名・自己紹介・アイコンURL。バリデーション違反 400＋`details`
- 完了条件：他人の非公開項目が一切返らない／自分の更新が即時反映される

### API-T04 ジャンル（一覧・追加申請・承認）
- エンドポイント：`GET /api/v1/genres`（公開一覧）、`POST /api/v1/genres/proposals`（ユーザーによる追加申請）、`GET /api/v1/me/genre-proposals`、`POST /api/v1/admin/genre-proposals/{id}/approve|reject`（管理系は API-T14 と連携）
- 対象ファイル：`api/genres/list.*`、`api/genres/propose.*`、`api/genres/proposals-mine.*`
- 入出力：申請＝名称＋説明 → 201 `status: pending`。同名・類似名の重複は 409（類似判定の厳密さは DEC-02）
- 例外：承認フローの要否自体が未確定（UNC-03）。承認制を採る場合の前提で設計し、即時反映に決まれば `status` を `approved` 初期値にするだけで済む形にする
- 完了条件：一覧に承認済みジャンルだけが出る／申請の状態が本人に追える

### API-T05 アセット出品CRUD・ファイルアップロード
- エンドポイント：`POST /api/v1/assets`（下書き作成）、`GET /api/v1/me/assets`、`GET|PATCH /api/v1/assets/{assetId}`（所有者のみ）、`DELETE /api/v1/assets/{assetId}`（下書きのみ）、`POST /api/v1/assets/{assetId}/upload-url`（署名付きアップロードURL発行）、`POST /api/v1/assets/{assetId}/files/complete`
- 対象ファイル：`api/assets/create.*`、`api/assets/list-mine.*`、`api/assets/get-owner.*`、`api/assets/update.*`、`api/assets/delete.*`、`api/assets/upload-url.*`、`api/assets/upload-complete.*`
- 入出力：作成＝タイトル／説明／ジャンルID／価格／ライセンス種別（UNC-09）→ 201 `status: draft`。価格は0以上整数、無料配布可否は DEC-05
- 例外：他人のアセットは 404。公開後の価格・実体ファイル変更は再審査が必要（DEC-06）。アップロード上限（容量・拡張子）は GATE-02 で実値確定
- 完了条件：下書きの一連のCRUDが所有者だけに効く／署名URL経由で実体が保管され、未完了アップロードは審査に進めない

### API-T06 REA審査投入・状態遷移
- エンドポイント：`POST /api/v1/assets/{assetId}/submit`（審査投入）、`POST /api/v1/assets/{assetId}/withdraw`（取下げ）
- 対象ファイル：`api/assets/submit.*`、`api/assets/withdraw.*`、`services/review-dispatch.*`
- 入出力：投入 → 202 `status: in_review`＋`reviewId`。必須項目不足は 400＋不足フィールド一覧
- 例外：審査中の再投入は 409。二重投入防止は状態チェック＋冪等キー併用
- 完了条件：投入したアセットが公開一覧に出ない／状態遷移が §3 通りにだけ起きる

### API-T07 REA審査結果の受信（コールバック／ポーリング・タイムアウト）
- エンドポイント：`POST /api/v1/internal/reviews/callback`（REA→当方、署名検証必須。連携方式がポーリングなら内部ジョブに置換＝UNC-02）、`GET /api/v1/assets/{assetId}/review-status`（出品者向け状態確認）
- 対象ファイル：`api/internal/review-callback.*`、`api/assets/review-status.*`、`services/review-timeout.*`
- 入出力：結果＝`reviewId`／判定（pass|reject）／理由コード配列／解析サマリ → 合格で `published`、差戻しで `rejected`＋理由を出品者へ開示
- 例外：署名不正 401。未知の `reviewId` 404。同一結果の再送は冪等に無視（200で既処理を返す）。タイムアウト（目安は GATE-03）は `in_review` 保持＋管理者向けに要確認として記録し、自動再投入は最大回数を制限
- 完了条件：結果受信で状態が正しく遷移する／再送で二重遷移しない／タイムアウト時に公開も差戻しもされない

### API-T08 カタログ（検索・一覧・詳細）
- エンドポイント：`GET /api/v1/assets`（公開一覧。`q`／`genreId`／`sort`／`page`／`limit`）、`GET /api/v1/assets/{assetId}`（公開詳細）
- 対象ファイル：`api/catalog/list.*`、`api/catalog/detail.*`
- 入出力：認証任意。返すのは `published` のみ。下書き・審査中・他人の非公開は詳細でも 404
- 例外・拡張性：`limit` 上限100。検索の実装方式（LIKE／全文検索）は件数規模で切替可能な形にし、方式確定は UNC-10
- 完了条件：公開分だけが検索・絞り込み・ソート通りに返る／ページネーションの `hasNext` が実件数と一致する

### API-T09 注文作成・購入
- エンドポイント：`POST /api/v1/orders`、`GET /api/v1/orders`（自分の注文一覧）、`GET /api/v1/orders/{orderId}`
- 対象ファイル：`api/orders/create.*`、`api/orders/list.*`、`api/orders/get.*`
- 入出力：作成＝`assetId`＋`Idempotency-Key` 必須 → 201 `status: pending_payment`＋決済へ進むための情報（形式は UNC-01 依存）
- 例外：自分のアセットは購入不可 422 `CANNOT_BUY_OWN`。購入済みの再購入 409 `ALREADY_OWNED`。販売停止中 409。価格はサーバ側の現在価格で確定し、クライアント申告価格は使わない
- 完了条件：再送・連打で注文が二重に作られない／購入済み判定がダウンロード可否と一致する

### API-T10 決済連携・Webhook
- エンドポイント：`POST /api/v1/payments/webhook`（事業者→当方、署名検証必須）、`GET /api/v1/orders/{orderId}/payment-status`
- 対象ファイル：`api/payments/webhook.*`、`api/orders/payment-status.*`、`services/payment-client.*`（事業者差し替え可能な境界）
- 入出力：Webhook＝決済イベント → 注文を `paid` に遷移し API-T11 のライセンス発行へ進む。事業者は UNC-01（Stripe等の候補比較は未実施、勝手に決めない）
- 例外：署名不正 401。同一イベント再送は冪等に処理。決済失敗は `payment_failed` とし、再決済の導線を返す。金額改ざん検知として注文金額と照合し、不一致は確定させず要確認に記録
- 完了条件：Webhook再送で二重確定しない／金額不一致の注文が `paid` にならない

### API-T11 ダウンロード・ライセンス
- エンドポイント：`GET /api/v1/purchases`（購入済み一覧）、`GET /api/v1/purchases/{purchaseId}/download`（署名付きURL発行）、`GET /api/v1/purchases/{purchaseId}/license`
- 対象ファイル：`api/purchases/list.*`、`api/purchases/download.*`、`api/purchases/license.*`
- 入出力：ダウンロード → 200 `{ "url": "...", "expiresAt": "..." }`（URLは短命、目安15分＝DEC-07）。ライセンス＝購入条件の要約（利用範囲は UNC-09）
- 例外：未購入 403（存在自体を隠す場合は404、DEC-08）。返金済みは 403 `REFUNDED`。発行回数の上限・記録は悪用対策として持つ（上限値は GATE-04）
- 完了条件：購入者本人だけがURLを取得できる／期限切れURLで実体にアクセスできない

### API-T12 レビュー・評価
- エンドポイント：`POST /api/v1/assets/{assetId}/reviews`（購入済みのみ）、`GET /api/v1/assets/{assetId}/reviews`、`PATCH|DELETE /api/v1/reviews/{reviewId}`（本人のみ）
- 対象ファイル：`api/reviews/create.*`、`api/reviews/list.*`、`api/reviews/update.*`、`api/reviews/delete.*`
- 入出力：星評価（1〜5）＋本文任意 → 201。集計（平均・件数）はアセット詳細に含める
- 例外：未購入 403 `NOT_PURCHASED`。同一アセットへの二重レビュー 409（更新はPATCHで）
- 完了条件：購入者だけが投稿できる／集計が投稿・編集・削除に追随する

### API-T13 出品者売上・販売管理
- エンドポイント：`GET /api/v1/me/sales`（売上一覧、期間絞り込み）、`GET /api/v1/me/sales/summary`（合計・手数料・振込予定額）、`GET /api/v1/me/assets/{assetId}/sales`
- 対象ファイル：`api/me/sales-list.*`、`api/me/sales-summary.*`、`api/me/asset-sales.*`
- 入出力：手数料率は UNC-04（未確定のため率は設定値として外出しし、応答に適用率を含める）。金額は注文確定時点の値を保持し、後からの率変更で過去分を再計算しない
- 完了条件：合計が注文明細の合算と一致する／他人の売上が見えない

### API-T14 管理者（審査補助・ジャンル承認・モデレーション）
- エンドポイント：`GET /api/v1/admin/reviews/stuck`（審査タイムアウト等の要確認一覧）、`POST /api/v1/admin/assets/{assetId}/suspend|restore`、`POST /api/v1/admin/genre-proposals/{id}/approve|reject`、`GET /api/v1/admin/reports`（通報一覧。通報APIは画面要件確定後に追加＝UNC-11）
- 対象ファイル：`api/admin/stuck-reviews.*`、`api/admin/suspend.*`、`api/admin/restore.*`、`api/admin/genre-approve.*`、`api/admin/reports.*`
- 入出力：管理者権限必須（一般ユーザーは 403、存在を隠すなら404＝DEC-08と統一）。操作は監査ログに記録（誰が・いつ・何を）
- 完了条件：管理者操作が監査ログに残る／停止したアセットがカタログと検索から即時に消える

## 6. DEC（決定事項・本書での仮置き）

- DEC-01：バージョニングはパス方式 `/api/v1`
- DEC-02：ジャンル重複は完全一致を 409 とし、類似名は警告に留める（仮置き、要確認）
- DEC-03：業務エラーは 422 を使う（審査差戻しの通知等）
- DEC-04：冪等キーの保持期間は24時間（仮置き）
- DEC-05：価格0円（無料）アセットを許可する（仮置き、要確認）
- DEC-06：公開後の価格変更・実体差し替えは再審査必須
- DEC-07：ダウンロード署名URLの有効期限は15分（仮置き）
- DEC-08：権限外リソースの扱いは原則404で統一（存在を漏らさない）

## 7. GATE（実装前に必要な確認・実値）

- GATE-01：画面設計PRのタスクID（SCR-Txx）・画面一覧と本書エンドポイントの対応付け
- GATE-02：アップロード上限（容量・許可拡張子・ファイル数）の実値
- GATE-03：REA審査タイムアウトの目安時間と再投入上限
- GATE-04：ダウンロードURL発行回数の上限値
- GATE-05：決済事業者の審査・Webhook仕様の入手（UNC-01確定後）

## 8. TEST（確認観点）

- TEST-01：共通エラー形式・ステータスコードが全エンドポイントで §2 通り
- TEST-02：認証なし／権限不足／他人のリソースで 401／403／404 が正しく分かれる
- TEST-03：冪等キー再送で注文・決済が二重化しない
- TEST-04：REA結果の再送・遅延・タイムアウトで状態遷移が壊れない
- TEST-05：ページネーション上限・ソート・絞り込みが実件数と一致する
- TEST-06：Webhook署名不正・金額不一致を確定させない
- TEST-07：未購入者・返金済み購入者がダウンロードできない

## 9. UNC（未確定事項）

- UNC-01：決済事業者（候補比較・手数料・振込サイクル未定）
- UNC-02：REAの実体と連携方式（コールバック／ポーリング／同期、審査項目・理由コード体系、解析対象ファイル形式）
- UNC-03：ジャンル追加の承認フロー（管理者承認制か、即時反映か）
- UNC-04：販売手数料率と出品者への振込方法・最低振込額
- UNC-05：認証方式（セッションCookie／Bearerトークン、外部IdP利用の有無）
- UNC-06：対応通貨（JPYのみか、複数通貨か）と税務扱い（インボイス等）
- UNC-07：返金ポリシー（デジタル商品の返金可否・条件・出品者負担）
- UNC-08：技術スタック（言語／フレームワーク／DB／ホスティング）と対象ファイルパスの確定形
- UNC-09：ライセンス種別（再配布可否・商用利用範囲などの区分）
- UNC-10：検索方式（部分一致で開始し全文検索へ移行する閾値）
- UNC-11：通報・違反対応フロー（通報APIの要否と管理者対応手順）
- UNC-12：アセットのバージョン管理（購入者へのアップデート配布の有無）

## 10. 画面設計（PR #1）との対応

画面設計PR #1（ブランチ `docs/screen-design-ai-store`、SCR-T01〜SCR-T13）を確認し、対応付けた（GATE-01 解消）。

| 画面タスク | 対応APIタスク |
|---|---|
| SCR-T01 共通レイアウト／ナビゲーション | API-T01（共通基盤） |
| SCR-T02 トップ・アセット一覧・検索／絞り込み | API-T08（カタログ） |
| SCR-T03 ジャンル表示・ユーザー追加 | API-T04（ジャンル） |
| SCR-T04 アセット詳細 | API-T08（カタログ詳細） |
| SCR-T05 出品フォーム（アップロード含む） | API-T05（出品CRUD・アップロード） |
| SCR-T06 REA自動審査ステータス表示・再審査導線 | API-T06／API-T07（審査投入・結果受信） |
| SCR-T07 購入／決済フロー | API-T09／API-T10（注文・決済） |
| SCR-T08 カート（条件付き導入） | API-T09 で直接購入を正とし、カートAPIは導入決定時に別タスクを追加 |
| SCR-T09 購入済みダウンロード | API-T11（ダウンロード・ライセンス） |
| SCR-T10 マイページ（出品管理・購入履歴・売上） | API-T03／API-T05／API-T13 |
| SCR-T11 認証／権限ガード | API-T02（認証・セッション） |
| SCR-T12 管理・運営審査補助画面（REA結果確認） | API-T14（管理者） |
| SCR-T13 共通状態・エラー／空状態コンポーネント | API-T01（共通エラー形式） |

- 差異メモ：画面側 UNC と本書 UNC は別番号体系（例：画面側のジャンル承認要否 UNC-04 ＝ 本書 UNC-03）。統合時は対応表を別途作る
