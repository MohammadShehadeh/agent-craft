// lib/query-error.ts — hands an expected failure to the query cache
import type { ErrorKey } from '@/lib/error-copy';

export class QueryError extends Error {
  constructor(readonly errorKey: ErrorKey) {
    super(errorKey);
  }
}
