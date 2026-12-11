import { randomUUID } from "node:crypto";
export const requestId = () => `req_${randomUUID()}`;
export const ok = (data, meta={}) => ({ data, meta: { requestId: requestId(), ...meta } });
export const errorBody = (err) => ({ error: { code: err.code ?? "INTERNAL_ERROR", message: err.message, details: err.details ?? [] }, meta: { requestId: requestId() } });
