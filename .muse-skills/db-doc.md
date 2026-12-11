# db-doc — myula-ai-store DB設計Skill

## 判断手順（DB設計書の要否）
- 必要: テーブル/カラム/リレーション/制約/インデックス/マイグレーション追加・変更、永続化ルール変更がある場合。
- 不要: 画面/APIのみでスキーマ・保存構造・永続化ルールに変更なしの場合（理由をPRコメントに明記）。
- 本件判定: 必要（新規構築で全面新設）。根拠は docs/db-design.md §0。

## プロジェクト固有の前提
- 対象repo: shortcut-guide/myula-ai-store。作成直後は空（コミット0/Issue0/PR0、2026-12-11確認）。並行チャットが画面(SCR-T01〜T13)/API設計を作成中。概念の正本対応: Asset=products、REA Review=review_jobs/review_results、Genres=genres、Checkout=orders/payments、Download=licenses/download_tokens。
- /grill-with-docs・/to-prd・/to-issues 成果物はrepo内に無い（UNC-10）。要件は提示文のみ。
- /mnt/ST3000 未マウントのため、本Skillはrepo内 .muse-skills/db-doc.md へのコミットで代替（指定パス /mnt/ST3000/myula-ai-store/.muse-skills/db-doc.md と等価扱い）。

## スキーマ配置・ORM/マイグレーション知見
- 配置案: 設計書 docs/db-design.md、図解 docs/db-design/archify/、マイグレーション db/migrations/NNNNNN_<機能>.up.sql（down対、1機能1ファイル）、クエリ db/queries/<機能>.sql。
- 共通規約: PK BIGINT identity＋外部公開UUID、TIMESTAMPTZ、金額NUMERIC(14,2)+CHAR(3)、列挙VARCHAR+CHECK（ENUM不採用）、version楽観ロック、論理削除は参照を守る表のみ。
- PostgreSQL前提（GATE-01で最終確定）。ORM未定（UNC-01）。制約違反は 23505→409 等へ変換する前提で設計。

## Archify ノウハウ（v3.3.5、ローカル: ~/workspace/myula-ai-store-work/archify-src/archify-main/archify/bin/archify.mjs）
- 手順: `node archify.mjs doctor`（全ok確認）→ JSON設計 → `validate erd <json> --json` → ok後に `render erd <json> <html> --quality standard` → `check <html> --json`。
- ERD JSON注意点（実測エラーと修正）:
  1. key:"fk" の属性には references:"<table>.id" が必須（無いと schema validation failed）。
  2. tag（domain）は同一タグのエンティティがグリッド上で solid rectangle（行/列/充填ブロック）になる配置でないと domain-not-drawn エラー。L字・散在禁止。→ 1タグ=1行に並べると安定。
  3. legend/content-overlap: meta.legend={"mode":"hidden"} と meta.viewBox 拡張（例 [1800,1200]）で解消。
  4. attribute-text-capacity: 長い属性名は entity の width を指定値まで拡張（例 270）。
  5. ラベル重なり: relationship に labelDy を付けると回避できる場合がある。
- 生成HTMLは約1MBになるためPRコメントへ全文埋め込みせず、repoへコミットしてリンク＋要点をコメントに書く。

## タスク分割ルール
- DB-T01〜のようにID付与し、各タスクに「対象テーブル・データ責務／対象ファイル（1機能1ファイル）／型・制約・整合性・インデックス／完了条件AC」を必須記載。DEC/GATE/TEST/UNCを併記し、未決定はUNCへ逃がす。
