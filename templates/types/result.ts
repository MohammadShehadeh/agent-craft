// types/result.ts
export type Result<T, K extends string> =
  | { ok: true; data: T }
  | { ok: false; errorKey: K; meta?: Record<string, string | number> };
