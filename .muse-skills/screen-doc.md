# Skill: screen-doc（画面設計書）— myula-ai-store

## 要否判断基準と今回の結論
- 必要: 画面レイアウト/UIコンポーネント/表示・入力項目/画面遷移/文言/フロント操作フローの変更・追加を含む場合。
- 不要: バックエンドAPI・DB・バッチ・インフラ・設定のみで画面に一切影響しない場合。迷う場合は影響範囲を確認し理由を明記。
- 今回の結論: **必要**。新規マーケットプレイス画面そのものの新規構築（一覧/詳細/出品/REA審査表示/購入/ダウンロード/マイページ/運営画面）。

## タスク分割ルール
- IDは `SCR-T01`〜連番。1タスク=個別に実装・レビューできる最小単位。
- 各タスク必須項目: タスクID・タスク名／目的・画面影響範囲／対象ファイル（1機能1ファイル、想定パス明記）／入出力・UI挙動・例外処理（通信エラー・空データ・二重送信・権限不足・レスポンシブ/件数増）／完了条件（Acceptance Criteria）。
- 今回: SCR-T01〜SCR-T13（内 SCR-T08 カートは条件付き導入、SCR-T13 は共通状態部品）。

## Archify ノウハウ（v3.3.5、実測）
- 取得: `git clone` はこのVMでハングしたため、codeload zip（https://codeload.github.com/tt-a1i/archify/zip/refs/heads/main）を取得し `archify/` フォルダのみ展開する方式が成功。
- 入口: `node archify/bin/archify.mjs doctor`（全項目 ok で ready）。
- 検証/出力: `node archify/bin/archify.mjs validate workflow <json> --json` → `node archify/bin/archify.mjs render workflow <json> <html>`。
- JSONスキーマ注意点（workflow, schema_version 1）:
  - `col` は 0〜5 のみ（6以上は schema/maximum エラー）。
  - 隣接列の直接エッジは列間クリアランス28px必須。デフォルト幅92pxでは重なるため、幅を小さくするかラベル/サブ表示を短くする。ラベル幅がノード幅を超えると node-label-overflow。
  - showcase 品質はラベルと他エッジ線の接触（label-route-clearance）まで error にする。収まらない場合は quality_profile を standard にし、問題ラベルを落とす。
  - レーンをまたぐ drop/return エッジは途中レーンの同列ノードを横切り edge-through-node になる。対策: レーン順を導線順に並べる／交差エッジは削除して cards で補う／明示 route を外して再計画させる。
  - エラーが複数レーンにまたがる例外線は交差が避けにくい。例外系は cards の Stop Conditions に寄せるのが安定。
- 今回の修正履歴: 幅92→64→48→40で column-capacity 解消 → エラー線ラベル削除 → quality standard 化 → 交差エッジ（REA→一覧の return、REA→例外、認証→出品）削除し cards へ移行 → レーン順を browse/buy/sell/account へ再編 → genre ノードを col5 へ移動しエッジ削除 → ラベル短縮（Top/List/REA/Pay 等）＋列容量の個別幅調整（asset_list=48）で validate ok=true。残存は viewport-height 警告のみ（error なし）。
- 成果物: `docs/archify/screen-flow.json` / `docs/archify/screen-flow.html`。

## PRコメント投稿手順
- 投稿先は **GitHub PR のみ**（add_issue_comment に PR番号を渡す）。Issue へのコメントは絶対禁止。
- 形式: HTML（`<section>`/`<table>`/`<ul>`）。タスク分割表＋Archify図解へのPR内ファイルリンクを含め、全文は `docs/screen-design.md` へのリンクで補う旨を明記。
- 投稿後は pull_request_read（get_comments）で読み戻し確認する。
