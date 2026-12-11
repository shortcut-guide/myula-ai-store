# 画面設計書: AIアセット販売ストア（myula-ai-store）

## 0. 画面設計書の要否判断: **必要**
- 理由: 本件は新規マーケットプレイスの画面そのものの新規構築であり、ストア一覧・検索、アセット詳細、出品フォーム、REA自動審査ステータス表示、購入/決済、ダウンロード、マイページ、運営審査補助など、画面レイアウト・UIコンポーネント・表示/入力項目・画面遷移・文言・フロントエンド操作フローの変更・追加を全面的に含む。判断基準の「必要なケース」に該当する。
- 技術スタック: **未確定**。本書は Next.js（App Router）前提でファイルパスを想定する（UNC-09）。

## 1. 画面一覧と目的
| 画面 | 目的 | 主タスク |
|---|---|---|
| トップ／アセット一覧・検索 | アセットを探す入口 | SCR-T01, T02 |
| ジャンル一覧／追加 | ユーザーがジャンルを追加・決定する | SCR-T03 |
| アセット詳細 | 内容確認と購入判断 | SCR-T04 |
| 出品フォーム | アセット登録・アップロード | SCR-T05 |
| REA審査ステータス | 自動解析審査の状態・理由・再審査 | SCR-T06 |
| 購入／決済 | 購入確定 | SCR-T07, T08 |
| 購入済み／ダウンロード | 取得とライセンス確認 | SCR-T09 |
| マイページ | 出品管理・購入履歴・売上 | SCR-T10 |
| ログイン／登録 | 認証 | SCR-T11 |
| 運営審査補助 | REA要確認の最終確認 | SCR-T12 |

## 2. 画面遷移概要
- 図解: `docs/archify/screen-flow.json` → Archify（v3.3.5）で `docs/archify/screen-flow.html` を出力（検証 ok、警告は viewport-height のみ）。
- 主導線: トップ → 一覧 → 詳細 → 購入/決済 → ダウンロード → マイページ。
- 出品導線: （認証ガード）→ 出品フォーム → REA自動審査 → 承認時のみ一覧へ公開。要確認は運営審査補助へ、却下は理由表示→修正→再審査。

## 3. タスク分割一覧
| ID | タスク名 | 対象ファイル |
|---|---|---|
| SCR-T01 | 共通レイアウト／ナビゲーション | app/layout.tsx / components/layout/Header.tsx, Footer.tsx, Nav.tsx |
| SCR-T02 | トップ・アセット一覧・検索／絞り込み | app/page.tsx / app/assets/page.tsx / components/asset/AssetCard.tsx, AssetGrid.tsx, SearchFilter.tsx |
| SCR-T03 | ジャンル表示・ユーザー追加 | app/genres/page.tsx / components/genre/GenreList.tsx, GenreCreateForm.tsx |
| SCR-T04 | アセット詳細 | app/assets/[id]/page.tsx / components/asset/AssetDetail.tsx, SamplePreview.tsx |
| SCR-T05 | 出品フォーム（アップロード含む） | app/sell/new/page.tsx / components/listing/ListingForm.tsx, FileUploader.tsx |
| SCR-T06 | REA自動審査ステータス表示・再審査導線 | app/sell/review/[id]/page.tsx / components/review/ReaStatus.tsx, ReReviewButton.tsx |
| SCR-T07 | 購入／決済フロー | app/checkout/page.tsx / components/checkout/CheckoutForm.tsx, PurchaseSummary.tsx |
| SCR-T08 | カート（条件付き導入） | app/cart/page.tsx / components/cart/CartList.tsx |
| SCR-T09 | 購入済みダウンロード | app/library/page.tsx / components/library/DownloadList.tsx, DownloadButton.tsx |
| SCR-T10 | マイページ（出品管理・購入履歴・売上） | app/mypage/page.tsx / components/mypage/ListingManager.tsx, PurchaseHistory.tsx, SalesSummary.tsx |
| SCR-T11 | 認証／権限ガード | app/login/page.tsx, app/register/page.tsx / components/auth/AuthGuard.tsx |
| SCR-T12 | 管理・運営審査補助画面（REA結果確認） | app/admin/reviews/page.tsx / components/admin/ReaReviewQueue.tsx, ReaResultDetail.tsx |
| SCR-T13 | 共通状態・エラー／空状態コンポーネント | components/feedback/LoadingState.tsx, EmptyState.tsx, ErrorState.tsx / lib/ui-messages.ts |

### SCR-T01: 共通レイアウト／ナビゲーション
- **目的・画面影響範囲**: 全画面共通のヘッダー・フッター・ナビ・認証状態表示の土台を作る
- **対象ファイル（1機能1ファイル方針）**: `app/layout.tsx / components/layout/Header.tsx, Footer.tsx, Nav.tsx`
- **入出力・UI挙動・例外処理**: 未ログイン時はログイン導線、ログイン時はマイページ・出品導線を表示。権限不足メニューは非表示。二重の遷移操作でも状態が壊れないこと。レスポンシブ: モバイルは折りたたみメニュー。
- **完了条件（Acceptance Criteria）**: 全画面で同一ヘッダーが表示され、主要導線（トップ/一覧/ジャンル/出品/マイページ）が機能し、モバイル幅で崩れない

### SCR-T02: トップ・アセット一覧・検索／絞り込み
- **目的・画面影響範囲**: トップとアセット一覧、キーワード検索・ジャンル/価格等の絞り込み・並び替え
- **対象ファイル（1機能1ファイル方針）**: `app/page.tsx / app/assets/page.tsx / components/asset/AssetCard.tsx, AssetGrid.tsx, SearchFilter.tsx`
- **入出力・UI挙動・例外処理**: 空データ時は空状態文言と出品導線を表示。通信エラー時は再試行ボタン。件数増に備えページネーション（または無限スクロール＋上限）。画像は遅延読込・代替テキスト。
- **完了条件（Acceptance Criteria）**: 検索・絞り込み・並び替えが結果へ即時反映され、0件/エラー/大量件数でも表示が崩れず再試行できる

### SCR-T03: ジャンル表示・ユーザー追加
- **目的・画面影響範囲**: ジャンル一覧表示と、ユーザーが新規ジャンルを追加・決定できる導線
- **対象ファイル（1機能1ファイル方針）**: `app/genres/page.tsx / components/genre/GenreList.tsx, GenreCreateForm.tsx`
- **入出力・UI挙動・例外処理**: 入力不備（空・重複・長すぎ）は項目横に理由を表示し送信しない。二重送信は送信中無効化で防止。追加ジャンルの承認要否は UNC-04（未確定）のため、即時反映か審査待ちかは設定値で切替可能な設計にする。
- **完了条件（Acceptance Criteria）**: ジャンル追加が成功/失敗/重複の各状態で正しく表示され、一覧・絞り込みへ反映される（承認フローは UNC-04 確定後に追従）

### SCR-T04: アセット詳細
- **目的・画面影響範囲**: アセットの内容・価格・作者・対応AI/形式・サンプル・購入導線の詳細表示
- **対象ファイル（1機能1ファイル方針）**: `app/assets/[id]/page.tsx / components/asset/AssetDetail.tsx, SamplePreview.tsx`
- **入出力・UI挙動・例外処理**: 存在しない/非公開/審査中アセットは理由付きで非表示（404相当）。購入済みなら購入ボタンではなくダウンロード導線を表示。画像・サンプル読込失敗時は代替表示。
- **完了条件（Acceptance Criteria）**: 詳細項目が欠落なく表示され、状態（未購入/購入済み/審査中/非公開）ごとに正しい導線だけが出る

### SCR-T05: 出品フォーム（アップロード含む）
- **目的・画面影響範囲**: 出品者がアセットファイル・説明・価格・ジャンルを登録するフォーム
- **対象ファイル（1機能1ファイル方針）**: `app/sell/new/page.tsx / components/listing/ListingForm.tsx, FileUploader.tsx`
- **入出力・UI挙動・例外処理**: 必須不備・対応外形式・容量超過は送信前に理由表示。アップロード中断時は再開/再選択を案内し、未完了のまま審査へ進めない。二重送信防止（送信中無効化＋冪等キー想定）。下書き保存の要否は UNC-07。
- **完了条件（Acceptance Criteria）**: 正常系で下書き→確認→審査送信まで完了し、形式/容量/必須エラーが全て送信前に止まる

### SCR-T06: REA自動審査ステータス表示・再審査導線
- **目的・画面影響範囲**: 出品後のREA自動解析審査の状態（受付/解析中/承認/却下/要確認）と結果理由、再審査申請導線
- **対象ファイル（1機能1ファイル方針）**: `app/sell/review/[id]/page.tsx / components/review/ReaStatus.tsx, ReReviewButton.tsx`
- **入出力・UI挙動・例外処理**: 解析中は自動更新（ポーリング間隔を定数化）し、長時間化したら目安と問い合わせ導線を表示。却下時は理由と修正箇所を表示し、修正→再審査へ進める。審査APIエラー時は状態を推測表示せず再取得を促す。REA仕様自体は UNC-02。
- **完了条件（Acceptance Criteria）**: 承認/却下/要確認/解析中の4状態が判別でき、却下時に理由確認→修正→再審査申請が完結する

### SCR-T07: 購入／決済フロー
- **目的・画面影響範囲**: 詳細/カートからの購入確認・決済・完了表示
- **対象ファイル（1機能1ファイル方針）**: `app/checkout/page.tsx / components/checkout/CheckoutForm.tsx, PurchaseSummary.tsx`
- **入出力・UI挙動・例外処理**: 決済手段は UNC-01（未確定）のため決済プロバイダ差し替え可能な境界に分離。決済失敗時は理由と再試行を表示し、購入権は付与しない。二重決済防止（処理中無効化＋冪等性）。途中離脱時は未完了である旨を明記。
- **完了条件（Acceptance Criteria）**: 決済成功時のみ購入済み状態になり、失敗/離脱/二重操作で二重課金・誤った権利付与が起きない（実決済は UNC-01 確定後）

### SCR-T08: カート（条件付き導入）
- **目的・画面影響範囲**: 複数アセットの一括購入のためのカート。設計判断: デジタル単品購入が主のため MVPでは直接購入を既定とし、カートは需要確認後に導入する条件付きタスクとする
- **対象ファイル（1機能1ファイル方針）**: `app/cart/page.tsx / components/cart/CartList.tsx`
- **入出力・UI挙動・例外処理**: カート内アセットが非公開/価格変更になった場合は購入前に差異を警告し、そのまま決済させない。空カート時は一覧への導線を表示。導入しない場合は本タスクを未着手として記録し、SCR-T07 の直接購入のみで成立させる。
- **完了条件（Acceptance Criteria）**: （導入時）追加/削除/合計再計算/状態変化警告が正しく動き、（非導入時）直接購入フローだけで購入が完結する

### SCR-T09: 購入済みダウンロード
- **目的・画面影響範囲**: 購入済みアセットのダウンロードとライセンス表示
- **対象ファイル（1機能1ファイル方針）**: `app/library/page.tsx / components/library/DownloadList.tsx, DownloadButton.tsx`
- **入出力・UI挙動・例外処理**: 未購入者にはダウンロード導線を出さない（権限不足は理由表示）。リンク期限切れ時は再発行ボタン。ダウンロード失敗時は再試行案内。再ダウンロード回数制限の有無は UNC-08。
- **完了条件（Acceptance Criteria）**: 購入者のみが対象アセットを取得でき、期限切れ/失敗から再発行・再試行で復帰できる

### SCR-T10: マイページ（出品管理・購入履歴・売上）
- **目的・画面影響範囲**: 出品一覧と状態管理、購入履歴、売上サマリの個人画面
- **対象ファイル（1機能1ファイル方針）**: `app/mypage/page.tsx / components/mypage/ListingManager.tsx, PurchaseHistory.tsx, SalesSummary.tsx`
- **入出力・UI挙動・例外処理**: 他人の情報は表示しない。空状態（出品なし/購入なし/売上なし）は各領域ごとに案内文を表示。売上は手数料率 UNC-03 が未確定のため、率を定数化し確定値を捏造表示しない。件数増時は各一覧にページネーション。
- **完了条件（Acceptance Criteria）**: 出品/購入/売上の3領域が自分のデータのみで表示され、各空状態とページングが機能する

### SCR-T11: 認証／権限ガード
- **目的・画面影響範囲**: ログイン/登録/ログアウトと、未認証・権限不足時のガード
- **対象ファイル（1機能1ファイル方針）**: `app/login/page.tsx, app/register/page.tsx / components/auth/AuthGuard.tsx`
- **入出力・UI挙動・例外処理**: 未認証で出品/購入/マイページへ進んだ場合はログインへ誘導し、ログイン後に元の画面へ戻す。権限不足（運営画面等）は理由付き403表示。セッション切れは再ログイン案内。二重ログイン送信は無効化。認証方式の詳細は UNC-06。
- **完了条件（Acceptance Criteria）**: 未認証/権限不足/セッション切れの全経路で適切に誘導・遮断され、ログイン後に元の操作へ復帰できる

### SCR-T12: 管理・運営審査補助画面（REA結果確認）
- **目的・画面影響範囲**: 運営がREA自動審査の結果・要確認アセットを確認し、承認/却下を補助判断する画面
- **対象ファイル（1機能1ファイル方針）**: `app/admin/reviews/page.tsx / components/admin/ReaReviewQueue.tsx, ReaResultDetail.tsx`
- **入出力・UI挙動・例外処理**: 運営権限なしではアクセス不可（SCR-T11と連携）。要確認が0件なら空状態表示。承認/却下は確認ダイアログ＋二重操作防止、操作結果を出品者向け状態（SCR-T06）へ反映。運営の最終判断権限の範囲は UNC-05。
- **完了条件（Acceptance Criteria）**: 要確認一覧→結果詳細→承認/却下が運営権限内でのみ完結し、結果が出品者画面へ反映される

### SCR-T13: 共通状態・エラー／空状態コンポーネント
- **目的・画面影響範囲**: 通信エラー・空データ・読込中・権限不足の共通表示部品と文言定数
- **対象ファイル（1機能1ファイル方針）**: `components/feedback/LoadingState.tsx, EmptyState.tsx, ErrorState.tsx / lib/ui-messages.ts`
- **入出力・UI挙動・例外処理**: 各画面が個別実装せず共通部品を使う。再試行は対象の再取得だけを行い画面全体を初期化しない。文言は lib/ui-messages.ts に定数化し、画面側に直書きしない。
- **完了条件（Acceptance Criteria）**: 対象画面全てが共通部品でエラー/空/読込を表示し、文言変更が定数1箇所で全画面へ反映される

## 4. 文言方針
- 文言は `lib/ui-messages.ts` に定数化し、画面へ直書きしない。状態語は統一する: 審査状態は「受付／解析中／承認／却下／要確認」、購入状態は「未購入／購入済み」。
- エラー文言は「何が起きたか＋次にできること（再試行/修正/問い合わせ）」の2要素を必ず含める。

## 5. 変更のしやすさ（保守性）
- 1機能1ファイル、共通状態表示は SCR-T13 の共通部品へ集約。審査ポーリング間隔・手数料率・ダウンロード制限など変動値は定数/設定に分離し、未確定値（UNC）を画面へ決め打ちしない。

## 6. 抜け漏れ・例外への備え（堅牢性）
- 共通例外: 通信エラー（再試行）、空データ（空状態＋次導線）、二重送信（送信中無効化＋冪等性）、権限不足（理由付き遮断＋ログイン誘導）、画面遷移の中断（未完了である旨の明示、決済・審査送信では状態を推測表示しない）。

## 7. 画面設計の自然さ（UI/UX）
- 主要操作は1画面1主ボタン。購入・承認/却下など不可逆操作は確認を挟む。戻る導線は常に確保し、ログイン後は元の画面へ復帰させる。

## 8. 処理の重さ・広がり（パフォーマンス・拡張性）
- 一覧はページネーション必須、画像は遅延読込＋リサイズ配信を前提、カードは固定アスペクトでレイアウトシフトを防ぐ。件数・項目が増えても一覧コンポーネント（SCR-T02/T13）の差し替えで対応できる構成にする。仮想化（virtual scroll）は件数実績を見て後付け可能とする。

## 9. 未確定事項（UNC）— 捏造せず確定待ち
- UNC-01: 決済手段・決済プロバイダ・返金ポリシー
- UNC-02: REAの正式名称・自動解析の仕様・判定基準・所要時間
- UNC-03: 販売手数料率・売上振込条件
- UNC-04: ユーザー追加ジャンルの承認要否（即時反映か審査制か）
- UNC-05: 運営による最終審査判断の権限範囲
- UNC-06: 認証方式（メール/SNS等）・本人確認の要否
- UNC-07: 出品の下書き保存の要否
- UNC-08: 再ダウンロード回数・期限の制限
- UNC-09: 技術スタック確定（本書は Next.js 前提の想定）
- UNC-10: アセットのライセンス形態・転売可否の表示ルール
