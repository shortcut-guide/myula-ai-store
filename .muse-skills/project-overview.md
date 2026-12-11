# project-overview — myula-ai-store

## プロジェクト概要
- AIアセット（プロンプト／ワークフロー／テンプレート等の「AIで時間短縮できる部品」）をユーザーが自由に売買できるプラットフォームの新規作成。
- 審査制: 出品は REA による自動解析で審査し、承認時のみ公開（想定フロー。REA仕様は未確定 UNC-02）。
- ジャンルは固定ではなく、ユーザーが追加で決定できる（承認要否は未確定 UNC-04）。

## リポジトリ現況
- shortcut-guide/myula-ai-store: 作成直後の完全な空リポジトリ（コミット0/Issue 0/PR 0、default branch main だが ref 未存在）から開始。
- main の初期コミットは並行工程（画面設計・API設計）がそれぞれ作成し、本ファイルは両工程の内容を統合したもの。

## 保存先の対応
- 指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/` はこのVMに未マウントのため、リポジトリ内 `.muse-skills/` へ代替保存する

## 想定画面構成（詳細は docs/screen-design.md、SCR-T01〜T13）
- トップ/一覧・検索、一覧絞り込み、ジャンル、詳細、出品、REA審査ステータス、購入/決済、（条件付き）カート、ダウンロード、マイページ、認証ガード、運営審査補助、共通状態部品。
- 図解: docs/archify/screen-flow.json → screen-flow.html（Archify v3.3.5、validate ok）。

## 工程メモ
- API設計: `docs/api-design.md`（タスクID API-T01〜API-T14）、図解は `docs/api-design/archify/`
- 画面設計: `docs/screen-design.md`（タスクID SCR-T01〜SCR-T13）
- 開発プロセスは Matt Pocock Skills（grill-with-docs / to-prd / to-issues / tdd）の連携が前提とされているが、本リポジトリへの導入は未実施。次工程は PRD/Issue 分割。
- 設計書・レビュー等のコメントは Issue ではなく PR へ投稿する。

## 未確定事項（抜粋、全文は画面設計書 §9）
- 決済手段/返金、REA正式名称・仕様、手数料率、ジャンル追加の承認要否、運営判断の権限範囲、認証方式、下書き保存、再ダウンロード制限、技術スタック（設計書は Next.js 前提の想定）、ライセンス形態。
