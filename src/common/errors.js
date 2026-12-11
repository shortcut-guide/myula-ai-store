export class ApiError extends Error {
  constructor(status, code, message, details=[]) { super(message); this.status=status; this.code=code; this.details=details; }
}
export const badRequest=(m="入力が正しくありません",d=[])=>new ApiError(400,"VALIDATION_ERROR",m,d);
export const unauthorized=(m="ログインが必要です")=>new ApiError(401,"UNAUTHORIZED",m);
export const forbidden=(m="権限がありません")=>new ApiError(403,"FORBIDDEN",m);
export const notFound=(m="見つかりません")=>new ApiError(404,"NOT_FOUND",m);
export const conflict=(code,m)=>new ApiError(409,code,m);
export const unprocessable=(code,m)=>new ApiError(422,code,m);
