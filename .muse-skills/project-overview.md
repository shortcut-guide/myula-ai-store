# project-overview — myula-ai-store

## プロジェクト概要
- AIアセット（プロンプト／ワークフロー／テンプレート等の「AIで時間短縮できる部品」）の売買マーケットプレイス
- ユーザーが自由に出品・購入できる。審査制で、審査は REA による自動解析
- ジャンルは固定ではなく、ユーザーが追加を決められる
- リポジトリ: shortcut-guide/myula-ai-store（初期コミットは API設計工程が作成、2026-12-11 時点で画面設計PRは未作成だった）

## 保存先の対応
- 指定パス `/mnt/ST3000/myula-ai-store/.muse-skills/` はこのVMに未マウントのため、リポジトリ内 `.muse-skills/` へ代替保存する

## 工程メモ
- API設計: `docs/api-design.md`（タスクID API-T01〜API-T14）、図解は `docs/api-design/archify/`
- 画面設計・DB設計は別工程の PR で追加される想定。画面タスクID（SCR-Txx）が判明したら API 設計と相互参照する
