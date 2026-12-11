# myula-ai-store

AIアセット（AIで時間短縮できる部品）販売ストア。ユーザーが自由に売買でき、出品はREA自動解析による審査制、ジャンルはユーザーが追加提案できる。

## 起動
- 必要: Node.js 20以上（外部依存なし）
- 起動: `npm start`（`PORT` 環境変数でポート変更可）
- テスト: `npm test`（node:test、35件）

## 構成（1機能1ファイル）
- `src/common/` 共通基盤（API-T01）: エラー形式・レスポンス・ページネーション・冪等・ハッシュ
- `src/auth/` 認証（API-T02）、`src/users/` プロフィール（API-T03）、`src/genres/` ジャンル（API-T04/SCR-T03）
- `src/assets/` 出品CRUD・版・ファイル・価格（API-T05）、`src/review/` REA審査（API-T06/T07、実REAはアダプタ境界＋モック）
- `src/catalog/` 公開カタログ（API-T08）、`src/orders/` 注文（API-T09）、`src/payments/` 決済Webhook（API-T10、事業者はモック境界）
- `src/purchases/` ダウンロード・ライセンス（API-T11）、`src/reviews/` 購入者レビュー（API-T12）
- `src/sales/` 売上（API-T13）、`src/admin/` 運営（API-T14）、`src/ui/` 画面共通部品（SCR-T01/T08/T11/T13）
- `db/migrations/` PostgreSQL DDL（DB-T01〜T16、1機能1ファイル）
- `tests/` 振る舞いテスト（タスク別ファイル）

## 判断（DEC-C）
- DEC-C01: スタックは設計書で未確定（UNC）のため、最小構成として Node.js 標準のみ（ESM＋node:test＋node:http）を採用。DBはインメモリ実装で振る舞いを検証し、正本DDLを `db/migrations/` に併置。実決済・実REA・署名URLはアダプタ/モック境界に留め、秘密情報は置かない（設定は `src/config.js` の開発用仮値のみ）。
- DEC-C02: APIレビュー指摘（PR #2）対応として、所有者詳細（`assets.getOwner`、所有者のみ・他人は404）と公開詳細（`catalog.detail`、publishedのみ）を分離した。
- UNC: 決済事業者・REA実体・手数料率・認証方式などは設計書のUNCのまま未確定。値は `src/config.js` に仮置き集約し、確定時に1か所で差し替える。
