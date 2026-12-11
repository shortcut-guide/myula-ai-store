# db-review — myula-ai-store DB設計レビューSkill

## 保存先の対応
- 指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/db-review.md` はこのVMに未マウントのため、リポジトリ内 `.muse-skills/db-review.md` へ代替保存（DB設計PR #5 のブランチ `docs/db-design` へ追加コミット）。

## レビュー対象の特定手順（実測）
- 作成直後のrepoは PR 0件から並行工程が順次作成する。`list_pull_requests` と対象ブランチの `list_commits` を間隔を置いて再確認し、設計コミット（例: `docs/db-design` の 485ff30「DB-T01..DB-T16」）が出てからPRを特定する。
- DB設計PRが未作成でもブランチ＋設計コミットがあれば、レビュー工程側で `create_pull_request`（head=設計ブランチ, base=main）してからレビューコメントを投稿してよい（PR #5 がこの方式）。
- レビュー本文は HTML形式でPRコメントへ投稿し、Issueへは投稿しない。投稿後は `pull_request_read get_comments` で読み戻し確認する。

## DB側の独自制約・前提（このプロジェクト固有）
- DBは PostgreSQL 前提（DEC-01、最終確定は GATE-01）。PKは BIGINT identity＋外部公開用 UUID `public_id` の二層方式。外部APIに出すIDは連番でなく UUID 側（API設計書 §2 と対応）。
- 金額は DB内 `NUMERIC(14,2)`＋`currency CHAR(3)`。APIは「最小通貨単位の整数＋currency」で返す規約のため、変換はAPI層の責務と明記が必要。
- 列挙値は VARCHAR＋CHECK（ENUM型は変更コストのため不採用）。状態値の正本は1か所に寄せる（画面/API/DBで別体系にしない）。
- 履歴を上書きしない: 価格=price_history、審査結果=review_jobs/review_results、監査=audit_logs（追記専用）。
- DBに保存しないもの: カード情報、ダウンロードトークンの平文（token_hash のみ）、パスワード等の認証秘密、ファイル実体（オブジェクトストレージ＋メタのみ）。
- 二重処理の防止: 注文=orders の `UNIQUE(buyer_id, idempotency_key)`、Webhook=payments/refunds の事業者ID複合UNIQUE、審査の再投入=review_jobs の attempt、同時更新=version 楽観ロック。
- 削除規則は表ごとに RESTRICT/CASCADE/SET NULL を明記する方針。論理削除（deleted_at）は参照を守る必要がある表のみ。

## レビュー観点（5観点＋図解）
1. わかりやすさ: 命名・型・制約の統一、図と本文の一致。
2. 変更のしやすさ: 重複保持の有無、ルール・固定値の散らばり。
3. 抜け漏れ・例外: NULL可否、UNIQUE、FK削除規則、同時更新、冪等、状態遷移の表外遷移。
4. DB設計の自然さ: 主キー・関連付け・型の素直さ、循環参照の扱い。
5. 処理の重さ・広がり: 複合インデックス、肥大化（ログ系のパーティション/保持期間）、検索方式。
6. Archify図解: JSONの references 実在照合、図と本文の FK・一意性・多重度の一致（下記の落とし穴参照）。

## 初回レビュー（PR #5、2026-12-11）の主な指摘パターン（次回再確認用）
- 🔴 状態値の体系が設計書間で不一致: DB の products は `approved` を独立状態に持つが API §3 には無い。orders は API に `fulfilled` があり DB に無い。ジャンルは API=申請リソース分離、DB=status方式。→ GATE-02 の実例として早期に正本を1つ決める。
- 🔴 Archify ERD と本文の矛盾: ERD の product_files は `product_id→products` 直結だが、本文 DB-T06 は `version_id→product_versions` で product_id の重複保持を明示的に禁止。図を正として実装すると設計意図と逆になる。
- 🟡 ERD の一意性表示は単独列に見えるが本文は複合UNIQUE（version_no、idempotency_key、provider_payment_id 等）。図に「複合」の注記が要る。
- 🟡 ERD に線が無いFKがある（licenses.product_id、product_reviews.buyer_id、review_jobs.requested_by、products.current_version_id）。「22リレーション」はFK総数ではない。
- 🟡 循環参照 products.current_version_id は、作成手順（同一TXで INSERT→INSERT→UPDATE）と FK の遅延可否の指定が要る。
- 🟡 「検証クエリで担保」と書かれた整合性（注文合計=明細合計、返金累計≦決済額、payouts の gross-fee=payout）はDB制約ではない。同時実行時の手順（行ロック等）か CHECK 化を検討。
- 🟡 review_results は job と1対1（job_id UNIQUE）。結果の「訂正」を上書きすると「履歴を上書きしない」原則と衝突する。訂正は新job等の規則を明記。
- 🟡 genres は slug UNIQUE のみで name の重複ルールが無い（API DEC-02 は同名409）。name の正規化＋重複チェックを検討。

## Archify（v3.3.5）ERDレビュー手順
- 生成元JSONを取得し、entities 数・relationships 数・各属性の `references` が実在エンティティを指すか機械照合する（db-doc.md の生成側ノウハウと対で使う）。
- 図の属性は要約表示になりやすい（例: payouts の金額3項目が amount 1つに見える）。「図は要約、列の正本は本文」と設計書側に明記があるか確認する。
- validate/check の PASS は「描画できる」ことの確認であり、本文との意味の一致は別途レビューで照合する。

## Matt Pocock Skills 連携メモ
- /grill-with-docs・/to-prd・/to-issues の成果物はrepo内に無く、要件は提示文のみ（DB設計書 UNC-10）。用語の正本対応（Asset=products 等）は設計書冒頭の対応表が入口。
- レビューで見つけた用語・状態値の不一致は、次工程の /to-issues 分割前に GATE として解消する形で残す。
