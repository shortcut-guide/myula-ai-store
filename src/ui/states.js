import { UI_MESSAGES, errorMessage } from "./messages.js";
// SCR-T13: 共通状態コンポーネント（文字列描画版。Next.js移行時は同名コンポーネントへ置換）
export const LoadingState=()=>`<div data-state="loading">${UI_MESSAGES.loading}</div>`;
export const EmptyState=(msg=UI_MESSAGES.emptyAssets)=>`<div data-state="empty">${msg}</div>`;
export const ErrorState=(what="読み込みに失敗しました")=>`<div data-state="error">${errorMessage(what)}<button>再試行</button></div>`;
