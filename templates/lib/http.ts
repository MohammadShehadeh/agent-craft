// lib/http.ts — every fetch in the app goes through here.
// As written it runs on the server and in the browser, so everything it imports works on
// both sides. For a private backend, start the file with `import 'server-only'` and read a
// server env value instead.
import type { Result } from '@/types/result';
import { env } from '@/env';
// The repo's own auth lookup.
import { getAuthHeaders } from '@/lib/auth';

export type SharedErrorKey = 'NETWORK' | 'TIMEOUT' | 'UNAUTHORIZED' | 'RATE_LIMITED';

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions<K extends string> {
  method: HttpMethod;
  body?: unknown; // sent as JSON
  fallbackKey: K; // any failed status the shared keys don't cover
  notFoundKey?: K; // a 404 gets this reason key instead of the catch-all
  signal?: AbortSignal; // caller cancellation, combined with the timeout
  keepalive?: boolean; // a write that may fire during tab close; never a read
}

const TIMEOUT_MS = 10_000;

const errorKeyFromStatus = <K extends string>(
  status: number,
  fallbackKey: K,
  notFoundKey?: K,
): SharedErrorKey | K => {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 404 && notFoundKey) return notFoundKey;
  if (status === 429) return 'RATE_LIMITED';
  return fallbackKey;
};

// exported for services that wrap a non-HTTP SDK.
// "Took too long, try again" and "check your connection" are different instructions to the user.
export const errorKeyFromException = (error: unknown): SharedErrorKey =>
  error instanceof DOMException && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK';

// data is unknown on purpose: the service parses it with its schema
export const http = async <K extends string>(
  path: string,
  { method, body, fallbackKey, notFoundKey, signal, keepalive }: RequestOptions<K>,
): Promise<Result<unknown, SharedErrorKey | K>> => {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);

  try {
    const headers = { 'Content-Type': 'application/json', ...(await getAuthHeaders()) };
    const response = await fetch(`${env.NEXT_PUBLIC_API_BASE_URL}${path}`, {
      method,
      headers,
      keepalive,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok) {
      const code = errorKeyFromStatus(response.status, fallbackKey, notFoundKey);
      return { data: null, error: { code } };
    }
    if (response.status === 204) return { data: null, error: null };

    return { data: await response.json(), error: null };
  } catch (error) {
    console.error(`Error in http ${method} ${path}::`, error);
    return { data: null, error: { code: errorKeyFromException(error) } };
  }
};
