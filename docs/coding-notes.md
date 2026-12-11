# 実装メモ（設計PRとの関係）
- 本実装PRは設計PR #1（画面）・#2（API）・`docs/db-design` ブランチ（DB、PR未作成時はUNC扱い）を前提とする。設計PRが main 未マージのため、本PRは main から分岐し、設計内容を前提として明記する。
- 未到着: DB設計PR、API/DB/セキュリティの個別レビューPR（2026-12-11 15:2x JST時点）。到着分（画面レビュー #3 の SCR-T06 指摘＝審査状態の自動更新停止時の案内）は `review-service.statusOf` の `stuck`/`nextAction` で反映済み。
