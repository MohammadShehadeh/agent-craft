// lib/error-copy.ts — the one place keys become words
import type { SharedErrorKey } from '@/lib/http';

// Each feature adds its union here: SharedErrorKey | InvoiceErrorKey | ContactErrorKey
export type ErrorKey = SharedErrorKey;

// Exhaustive on purpose: a key without copy is a compile error.
export const errorCopy: Record<ErrorKey, string> = {
  NETWORK: 'Connection failed. Check your internet and try again.',
  TIMEOUT: 'That took too long. Try again.',
  UNAUTHORIZED: 'You need to sign in to do that.',
  RATE_LIMITED: 'Too many requests. Wait a moment and retry.',
};
