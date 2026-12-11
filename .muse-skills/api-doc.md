# api-doc — API設計工程 Skill（myula-ai-store）

保存先対応：指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/api-doc.md` はこのVMに未マウントのため、リポジトリ内 `.muse-skills/api-doc.md` に代替保存する。

## 要否判断（本プロジェクトでの適用結果）
- 判断：**必要**。新規マーケットプレイスでAPIエンドポイント新設が全面的（認証／出品CRUD／ジャンル追加／REA審査連携／検索／購入・決済／DL・ライセンス／レビュー）
- 判断基準：新設・変更・削除、入出力・ステータスコード変更、外部連携仕様変更があれば必要。見た目・文言・CSSのみ、DB内部のみで契約不変なら不要（理由をPRコメントに明記）

## API設計の要点（本プロジェクト）
- 正本：`docs/api-design.md`、タスクID API-T01〜API-T14、共通規約は同書 §2（`/api/v1`、共通エラー形式 `error.code`、ページネーション上限100、冪等キー必須は注文・決済系）
- 状態：アセット draft→in_review→published/rejected、注文 pending_payment→paid→fulfilled。REAタイムアウト時は in_review 保持（自動公開・自動差戻し禁止）
- 未確定は UNC-01〜12（決済事業者、REA実体・連携方式、ジャンル承認フロー、手数料率、認証方式、技術スタック等）。勝手に確定しない

## 調査手順（次回の最短手順）
1. GitHub MCP：`list_pull_requests`／`list_commits`（call-read-tool）、`list_branches`（call-tool）で現況確認。空リポジトリは list_commits が 409 "Git Repository is empty" を返す
2. 画面設計PRがあれば SCR-Txx と画面一覧を読み、APIと対応付け（GATE-01）。2026-12-11 のAPI工程開始時点では画面PR未作成だった
3. 変更は push_files（スナップショット方式、`--source-dir`＋NUL区切りpaths-file、同期記録は source-dir の隣に `<dir>.muse-github-snapshot-sync.json`）。書き込み後は必ず読み戻し

## Archify ノウハウ
- ソース：`~/workspace/archify-intro/stage/.agents/skills/archify/`（v3.3.5）。手順は同梱 SKILL.md と references/authoring-defaults.md
- コマンド：`node <archify>/bin/archify.mjs finalize <type> <candidate.json> <output.html> --quality showcase --json`
- 新規 Architecture は `"layout": {"mode": "auto"}`、pos/size を書かない。meta.quality_profile は showcase、meta.output は相対パス
- よく出るエラーと修正：
  - Sequence `schema/minimum: /messages/N/y must be >= 160` → 全メッセージ・segment・activation の y を一括で下げる（先頭は170以上に）
  - `finalize/receipt-publication ... finalize-receipt-changed-during-inspection` → 再実行時に `--out-dir review-<n>` を付けて証跡フォルダを分ける
  - browser-check：このVMでは素の Chrome が無く `viewer/chrome-unavailable` で skip。`ARCHIFY_CHROME=/opt/meta-chromium/chrome` は WebGLポリシーで起動失敗、`hatch-chromium-sandbox` は file:// が `ERR_FILE_NOT_FOUND` になる。validate／deliver／check の3ゲート PASS をもって成果物とし、browser-check 未実施を正直に記録する
- 本プロジェクトの図：`docs/api-design/archify/api-architecture.html`（architecture）／`api-flow.html`（sequence）。生成元JSONも同フォルダに置く

## PR運用
- 投稿先は PR コメントのみ（Issueコメント禁止）。`add_issue_comment` を PR番号に対して使う
- 長文は分割投稿し、各分割に連番を入れる。投稿後は `pull_request_read`（comments）で読み戻し、末尾切断がないか確認する
