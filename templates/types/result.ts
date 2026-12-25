// types/result.ts
export interface ResultError<K extends string> {
  code: K;
  meta?: Record<string, string | number>;
}

export type Result<T, K extends string> =
  | { data: T; error: null }
  | { data: null; error: ResultError<K> };
