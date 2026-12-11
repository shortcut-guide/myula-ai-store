# myula-ai-store DB設計書

- 対象: shortcut-guide/myula-ai-store（新規AIアセット販売ストア。ユーザーが自由に売買可能、審査制、REAによる自動解析で審査、ジャンルはユーザーが追加決定できる）
- 画面側命名との整合: 画面設計の SCR-T01〜T13、呼称 Asset＝本書の products、REA Review＝DB-T09、Genres＝DB-T04、Checkout＝DB-T10/T11、Download/所有アセット＝DB-T12、My Page売上・履歴＝DB-T10/T13。API設計書は並行作成中のため、名称が変わる場合は本書の追補で合わせる（GATE-02）。
- 前提資料の制約: /grill-with-docs・/to-prd・/to-issues の成果物はリポジトリ内に存在せず、要件は提示文のみ。これを UNC-10 として明記し、未決定事項は確定せず UNC/GATE に逃がす。

## 0. DB設計書の要否判断：必要

- 理由: 新規構築であり、テーブル・カラム・リレーション・制約・インデックス・マイグレーションを全面新設し、永続化ルール（審査状態、冪等な注文、購入後ライセンス、ダウンロード期限/回数、売上分配）も新規に定めるため。「画面/APIのみでDB変更なし」には該当しない。

## 1. 前提・共通方針（5観点）

1. 可読性: テーブル名は複数形snake_case、役割は本書タスク表が正本。金額・状態・時刻の命名を全表で統一。
2. 保守性（正規化）: 商品と版とファイルを分離（DB-T05/T06）、価格は履歴化（DB-T08）、多対多は中間表（DB-T07）。ルールの正本はDB制約＋本書、アプリ側に散在させない。
3. 堅牢性: NULL可否・UNIQUE・FK削除規則（RESTRICT/CASCADE/SET NULL）をタスク毎に明記。同時更新は version 楽観ロック、外部連携と注文は冪等キー/事業者ID UNIQUEで二重処理を防ぐ。
4. 自然さ: PKは BIGINT identity、外部公開IDは UUID を別列で持つ二層方式。金額は NUMERIC、時刻は TIMESTAMPTZ、真偽は BOOLEAN、列挙は VARCHAR+CHECK（ENUM型は変更コストのため不採用）。
5. パフォーマンス・拡張性: 一覧系は複合インデックスを先行設計（DB-T16）、ログ系はパーティション/アーカイブ候補、ファイル実体はDB外（オブジェクトストレージ）。

- DB製品: PostgreSQL 前提（DEC-01、最終確定は GATE-01）。ORM/マイグレーション: 1機能1マイグレーションファイル（up/down対）、SQLの正本は db/migrations、クエリは db/queries に機能別1ファイル。採用ORMは UNC-01。

## 2. 全体構成（Archify ERD）

- JSON: `docs/db-design/archify/db-erd.json`（22エンティティ／22リレーション）
- HTML: `docs/db-design/archify/db-erd.html`（Archify v3.3.5、`validate erd` ok、`render erd` 成功、`check` ok。修正ループ3回: FK references必須／domainタグは矩形配置必須／legend重なりは mode=hidden＋viewBox拡張、属性幅不足は width 拡張）
- テーブル一覧: users, user_identities, genres, products, product_versions, product_files, product_genres, price_history, review_jobs, review_results, orders, order_items, payments, refunds, licenses, download_tokens, payouts, product_reviews, favorites, audit_logs, outbox_events, idempotency_keys

## 3. 実装タスク分割

### DB-T01: 共通基盤・監査基盤

- 対象テーブル・データ責務: 全テーブル共通規約（対象テーブルなし＝規約自体）
- 対象ファイル（1機能1ファイル）: `db/migrations/000001_create_extensions_and_common.up.sql / db/queries/common.sql`
- 型/制約・整合性・インデックス: id BIGINT GENERATED ALWAYS AS IDENTITY PK、public_id UUID DEFAULT gen_random_uuid()（外部公開する表のみ）、created_at/updated_at TIMESTAMPTZ NOT NULL DEFAULT now()、version INT NOT NULL DEFAULT 0（楽観ロック）、deleted_at TIMESTAMPTZ NULL（論理削除は対象表のみ）。金額は NUMERIC(14,2)+currency CHAR(3)、float禁止。updated_atはアプリ側で更新しDBトリガに依存しない
- 完了条件（AC）: 空DBへup適用で拡張(pgcrypto/citext)と規約サンプル表が作れる／downで完全に戻る／version競合更新が0行となり409へ変換できる

### DB-T02: users / ユーザー・アカウント

- 対象テーブル・データ責務: users: 売り手・買い手・管理者を担う単一アカウント。email CITEXT NOT NULL UNIQUE、display_name VARCHAR(80) NOT NULL、status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK(active/suspended/deleted)、role VARCHAR(24) NOT NULL DEFAULT 'user' CHECK(user/admin)
- 対象ファイル（1機能1ファイル）: `db/migrations/000002_create_users.up.sql / db/queries/users.sql`
- 型/制約・整合性・インデックス: 削除はdeleted_at論理削除のみ（注文・売上参照を守る）。email重複は23505を409へ。インデックス: UNIQUE(email), (status,created_at)
- 完了条件（AC）: 同一email（大文字小文字差含む）で2件作れない／削除済みユーザーの過去注文が参照可能／AC単体テストPASS

### DB-T03: user_identities / 認証識別

- 対象テーブル・データ責務: user_identities: 外部認証識別子。user_id FK->users RESTRICT、provider VARCHAR(32) NOT NULL、provider_subject VARCHAR(191) NOT NULL、UNIQUE(provider,provider_subject)
- 対象ファイル（1機能1ファイル）: `db/migrations/000003_create_user_identities.up.sql / db/queries/user_identities.sql`
- 型/制約・整合性・インデックス: パスワードハッシュ等秘密は本表に置かない（UNC-02認証方式）。ユーザー削除時もRESTRICTで保持し監査可能に。インデックス: UNIQUE(provider,provider_subject), (user_id)
- 完了条件（AC）: 同一外部識別子が2ユーザーに紐付かない／存在しないuser_idはFK違反で弾く

### DB-T04: genres / ジャンル（ユーザー追加可）

- 対象テーブル・データ責務: genres: ユーザーが追加提案できる分類。name VARCHAR(120) NOT NULL、slug VARCHAR(80) NOT NULL UNIQUE（小文字ハイフン正規化後に一意）、status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK(pending/approved/rejected/hidden)、created_by FK->users SET NULL
- 対象ファイル（1機能1ファイル）: `db/migrations/000004_create_genres.up.sql / db/queries/genres.sql`
- 型/制約・整合性・インデックス: 承認前(pending)は公開一覧に出さない（WHERE status='approved'）。slug競合は提案時に候補を返す。インデックス: UNIQUE(slug), (status,name)
- 完了条件（AC）: pendingジャンルが公開クエリに出ない／slug重複登録が409／承認で即一覧反映

### DB-T05: products / アセット本体

- 対象テーブル・データ責務: products（画面側呼称: Asset）: seller_id FK->users RESTRICT、title VARCHAR(200) NOT NULL、description TEXT、status VARCHAR(24) NOT NULL DEFAULT 'draft' CHECK(draft/in_review/approved/rejected/published/suspended/archived)、current_version_id FK->product_versions（循環参照はバージョン作成後にUPDATEで設定、NULL許容は下書きのみ）
- 対象ファイル（1機能1ファイル）: `db/migrations/000005_create_products.up.sql / db/queries/products.sql`
- 型/制約・整合性・インデックス: 公開条件: status='published' AND 現行バージョンの審査approved（DB-T09）が揃うこと。楽観ロックversion必須。インデックス: (status,created_at DESC), (seller_id,status), title検索はDB-T16
- 完了条件（AC）: 審査未承認の商品が公開クエリで0件／状態遷移表外の遷移をCHECK+アプリ検証で拒否

### DB-T06: product_versions / product_files

- 対象テーブル・データ責務: product_versions: product_id FK CASCADE、version_no INT NOT NULL、UNIQUE(product_id,version_no)、changelog TEXT。product_files: version_id FK->product_versions CASCADE（product_idは版経由で辿り重複保持しない）、storage_key VARCHAR(512) NOT NULL UNIQUE、sha256 CHAR(64) NOT NULL、size_bytes BIGINT NOT NULL CHECK(size_bytes>=0)、mime_type VARCHAR(127)
- 対象ファイル（1機能1ファイル）: `db/migrations/000006_create_product_versions_files.up.sql / db/queries/product_files.sql`
- 型/制約・整合性・インデックス: ファイル実体はオブジェクトストレージ、DBはメタのみ。同一storage_key再登録不可。版削除は公開中版では禁止（アプリ検証＋FK）。インデックス: UNIQUE(storage_key), (version_id), (sha256)
- 完了条件（AC）: 同一版へ同名version_noを再登録できない／ハッシュ不一致ファイルは審査へ進めない（連携AC）

### DB-T07: product_genres / 多対多

- 対象テーブル・データ責務: product_genres: 複合PK(product_id,genre_id)、各FK CASCADE、is_primary BOOLEAN NOT NULL DEFAULT false。主ジャンルは商品あたり最大1つ＝部分UNIQUEインデックス (product_id) WHERE is_primary
- 対象ファイル（1機能1ファイル）: `db/migrations/000007_create_product_genres.up.sql / db/queries/product_genres.sql`
- 型/制約・整合性・インデックス: 未承認ジャンルへの紐付けは公開時に除外。インデックス: (genre_id,product_id), 部分UNIQUE主ジャンル
- 完了条件（AC）: 主ジャンル2件目が制約違反／ジャンル別一覧がインデックスで引ける

### DB-T08: price_history / 価格・改定履歴

- 対象テーブル・データ責務: price_history: product_id FK CASCADE、amount NUMERIC(14,2) NOT NULL CHECK(amount>=0)、currency CHAR(3) NOT NULL DEFAULT 'JPY'、effective_from TIMESTAMPTZ NOT NULL、effective_to TIMESTAMPTZ NULL。現在価格＝effective_to IS NULL の1件（部分UNIQUE (product_id) WHERE effective_to IS NULL）
- 対象ファイル（1機能1ファイル）: `db/migrations/000008_create_price_history.up.sql / db/queries/pricing.sql`
- 型/制約・整合性・インデックス: 価格改定はUPDATEでなく履歴追加＋旧行closeを同一TX。注文時はorder_itemsへ価格スナップショットを複写し後変しない。無料価格0を許容するかはUNC-05
- 完了条件（AC）: 現在価格が常時最大1件／改定後に過去注文金額が変わらない

### DB-T09: review_jobs / review_results（REA審査）

- 対象テーブル・データ責務: review_jobs: product_id・version_id FK RESTRICT、status VARCHAR(24) NOT NULL DEFAULT 'queued' CHECK(queued/running/succeeded/failed/cancelled)、attempt INT NOT NULL DEFAULT 0、requested_by FK->users SET NULL、UNIQUE(version_id,attempt)。review_results: job_id FK CASCADE UNIQUE、verdict VARCHAR(24) NOT NULL CHECK(approved/rejected/needs_review)、score NUMERIC(5,2)、reasons JSONB NOT NULL DEFAULT '[]'、model_version VARCHAR(64)
- 対象ファイル（1機能1ファイル）: `db/migrations/000009_create_rea_review.up.sql / db/queries/rea_review.sql`
- 型/制約・整合性・インデックス: 再審査は新job（attempt+1）を作り過去結果を上書きしない。succeeded後の状態逆行禁止。JSONB reasonsはスキーマをアプリ側で検証（GINインデックスは検索要件確定まで付けない＝UNC-06）。インデックス: (status,created_at) ジョブ取得用、UNIQUE(job_id)
- 完了条件（AC）: 同一版の審査結果履歴が全件残る／approvedでない版は公開不可（DB-T05連携）／失敗jobの再投入がattemptで追える

### DB-T10: orders / order_items（冪等・状態遷移）

- 対象テーブル・データ責務: orders: buyer_id FK RESTRICT、status CHECK(pending_payment/paid/payment_failed/cancelled/refunded/partially_refunded)、total_amount NUMERIC(14,2)、currency CHAR(3)、idempotency_key VARCHAR(128)、UNIQUE(buyer_id,idempotency_key)。order_items: order_id FK CASCADE、product_id FK RESTRICT、price_amount/currency/titleスナップショット、UNIQUE(order_id,product_id)
- 対象ファイル（1機能1ファイル）: `db/migrations/000010_create_orders.up.sql / db/queries/orders.sql`
- 型/制約・整合性・インデックス: 二重送信は冪等キーUNIQUEで1注文のみ。状態遷移はpaid後のcancelled直接遷移を禁止（返金経由）。同時更新はversion楽観ロック。インデックス: (buyer_id,created_at DESC), (status,created_at)
- 完了条件（AC）: 同一冪等キー再送で注文が増えない／遷移表外を拒否／金額合計＝明細合計の検証クエリが一致

### DB-T11: payments / refunds（決済連携参照）

- 対象テーブル・データ責務: payments: order_id FK RESTRICT、provider VARCHAR(32) NOT NULL、provider_payment_id VARCHAR(191)、UNIQUE(provider,provider_payment_id)、status CHECK(requires_action/processing/succeeded/failed/cancelled)、amount/currencyはordersと一致検証。refunds: payment_id FK RESTRICT、provider_refund_id UNIQUE(provider,provider_refund_id)、amount CHECK(<=元決済額はアプリ+検証クエリ)、status CHECK(requested/processing/succeeded/failed)
- 対象ファイル（1機能1ファイル）: `db/migrations/000011_create_payments_refunds.up.sql / db/queries/payments.sql`
- 型/制約・整合性・インデックス: カード情報はDBに一切保存しない（事業者側トークンのみ）。Webhook再送はprovider ID UNIQUEで冪等。事業者未定＝UNC-03
- 完了条件（AC）: 同一Webhook2回でpaymentsが増えない／返金累計が決済額を超える行を作れない

### DB-T12: licenses / download_tokens（購入後権利）

- 対象テーブル・データ責務: licenses: order_item_id FK RESTRICT UNIQUE、buyer_id・product_id FK RESTRICT、status CHECK(active/revoked/expired)、granted_at NOT NULL。download_tokens: license_id FK CASCADE、token_hash CHAR(64) NOT NULL UNIQUE（平文保存禁止）、expires_at NOT NULL、max_downloads INT、used_count INT NOT NULL DEFAULT 0、revoked_at NULL
- 対象ファイル（1機能1ファイル）: `db/migrations/000012_create_licenses_downloads.up.sql / db/queries/licenses.sql`
- 型/制約・整合性・インデックス: 権利付与はpaid注文の明細からのみ（アプリTX＋UNIQUEで二重付与防止）。期限・回数の既定値はUNC-07。ダウンロード時にused_countを原子的UPDATE（WHERE used_count<max_downloads）
- 完了条件（AC）: 未払い明細にlicenseが作れない／期限切れ・回数超過トークンが使えない／トークン平文がDBに無い

### DB-T13: payouts / 売上分配

- 対象テーブル・データ責務: payouts: seller_id FK RESTRICT、period_start/period_end DATE、gross_amount/platform_fee_amount/payout_amount NUMERIC(14,2)、currency CHAR(3)、status CHECK(calculated/pending/paid/failed/on_hold)、UNIQUE(seller_id,period_start,period_end,currency)
- 対象ファイル（1機能1ファイル）: `db/migrations/000013_create_payouts.up.sql / db/queries/payouts.sql`
- 型/制約・整合性・インデックス: 分配率は設定値（UNC-04）を計算時にスナップショット保存し遡及変更しない。金額再計算は新行でなく状態遷移＋監査。インデックス: (seller_id,period_start DESC), (status)
- 完了条件（AC）: 同一期間・売り手で二重計上できない／gross-fee=payoutの検算が一致

### DB-T14: product_reviews / favorites（採用）

- 対象テーブル・データ責務: product_reviews: product_id・buyer_id FK CASCADE/RESTRICT、rating SMALLINT NOT NULL CHECK(1..5)、body TEXT、UNIQUE(product_id,buyer_id)、購入済み（licenses active）のみ投稿可（アプリ検証）。favorites: 複合PK(user_id,product_id)、各FK CASCADE
- 対象ファイル（1機能1ファイル）: `db/migrations/000014_create_reviews_favorites.up.sql / db/queries/reviews.sql`
- 型/制約・整合性・インデックス: 評価集計は都度AVGでなくDB-T16の集計方針に従う。インデックス: (product_id,created_at DESC), favorites(user_id,created_at DESC)
- 完了条件（AC）: 未購入者のレビューを拒否／同一商品へ2件目のレビューがUNIQUE違反／お気に入り重複が冪等

### DB-T15: audit_logs / outbox_events / idempotency_keys

- 対象テーブル・データ責務: audit_logs: actor_id FK SET NULL、action VARCHAR(80)、target_type VARCHAR(64)、target_id BIGINT、metadata JSONB DEFAULT '{}'、created_atのみ（更新・削除しない追記専用）。outbox_events: event_type、aggregate_type/id、payload JSONB、published_at NULL、UNIQUE(event_type,aggregate_type,aggregate_id,created_at)は付けず配信側冪等に委ねる旨明記。idempotency_keys: UNIQUE(actor_id,key)、request_hash CHAR(64)、response_status INT、expires_at
- 対象ファイル（1機能1ファイル）: `db/migrations/000015_create_platform_logs.up.sql / db/queries/platform_logs.sql`
- 型/制約・整合性・インデックス: 監査・outboxは肥大化対策として月次パーティション候補（DB-T16）。業務TXと同一TXでoutbox記録（dual-write禁止）。保持期間はUNC-08
- 完了条件（AC）: 業務更新とoutbox行が同一TXで原子的に残る／監査行がUPDATEできない（権限/運用）

### DB-T16: 検索インデックス・肥大化対策・運用

- 対象テーブル・データ責務: 対象: 全テーブル横断。商品検索 (status,created_at DESC)、ジャンル別 (genre_id,product_id) 経由、売り手別・買い手別一覧、review_jobs未処理取得 (status,created_at)、audit/outbox月次パーティション検討、古いdownload_tokens・idempotency_keysの期限切れ削除ジョブ、統計はEXPLAIN ANALYZE前提
- 対象ファイル（1機能1ファイル）: `db/migrations/000016_create_search_indexes.up.sql / db/queries/search.sql`
- 型/制約・整合性・インデックス: 全文検索（pg_trgm / 日本語形態素）はUNC-09で確定するまでtitle部分一致インデックスに留める。N+1回避: 一覧クエリはJOIN/集約を1クエリに。肥大化: ログ系は保持期間経過分をアーカイブ後に削除（物理削除可はログ系のみ）
- 完了条件（AC）: 代表クエリ3種（一覧/ジャンル別/マイページ）でSeq Scanにならない（検証データ投入時）／期限切れトークン削除ジョブが冪等

## 4. DEC / GATE / TEST / UNC

### DEC（決定）
- DEC-01: DBはPostgreSQL前提、PK二層方式（BIGINT identity＋UUID public_id）、金額NUMERIC、列挙はVARCHAR+CHECK。
- DEC-02: 価格・審査結果・監査は履歴を上書きせず追記/履歴化する。
- DEC-03: カード情報・ダウンロードトークン平文・認証秘密はDBに保存しない。
- DEC-04: product_reviews / favorites は採用する（購入者レビュー＋お気に入り、DB-T14）。

### GATE（着手/確定ゲート）
- GATE-01: DB製品・ホスティングの最終確定（PostgreSQL前提の承認）。
- GATE-02: API設計書の確定名称・状態値と本書の突合（並行作成中のため）。
- GATE-03: 決済事業者確定後に DB-T11 の provider 値域とWebhook仕様を追補するまで、決済本実装に進まない。

### TEST（検証観点）
- TEST-01: 全マイグレーション up→down→up の往復が空DBで成功する。
- TEST-02: UNIQUE/FK/CHECK の各制約違反が期待通り弾かれる（タスク毎AC）。
- TEST-03: 冪等キー再送・Webhook再送で二重レコードができない。
- TEST-04: 楽観ロック競合が409相当に変換される。
- TEST-05: Archify `validate erd` ok / `check` 生成HTML ok（本書作成時に実施済み）。
- TEST-06: ERD JSONの全FK references が実在エンティティを指すことを機械照合（本書作成時に実施済み、エラー0）。

### UNC（未決定・勝手に確定しない）
- UNC-01: ORM/クエリライブラリの選定。
- UNC-02: 認証方式（メール/外部IdP等）とセッション永続化先。
- UNC-03: 決済事業者と通貨対応範囲（JPY以外）。
- UNC-04: プラットフォーム手数料率・分配率と税務扱い。
- UNC-05: 無料アセット（価格0）の可否。
- UNC-06: REAのスコア閾値、reasons JSONBスキーマ、needs_review時の人手審査フロー。
- UNC-07: ダウンロード期限・回数の既定値、ライセンス譲渡可否。
- UNC-08: 監査ログ/outbox/冪等キーの保持期間。
- UNC-09: 商品検索の方式（部分一致/pg_trgm/外部検索）。
- UNC-10: /grill-with-docs・/to-prd・/to-issues 成果物が未提供のため、要件詳細は提示文範囲に限られる。

## 5. 状態遷移（要約）

- products: draft -> in_review -> approved -> published / rejected -> draft（再提出）、published -> suspended / archived
- review_jobs: queued -> running -> succeeded / failed -> queued（再投入, attempt+1）/ cancelled
- orders: pending_payment -> paid / payment_failed / cancelled、paid -> partially_refunded -> refunded
- licenses: active -> revoked / expired
