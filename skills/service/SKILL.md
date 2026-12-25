---
name: service
description: Write a service or server boundary — one http client, zod-parsed data, a Result with error keys, no throws to the UI. Use when calling an API, database, or SDK, adding a server action or route handler, or about to write fetch() or process.env.
---

# agent-craft Service & Boundary

Every rule about talking to the outside world lives here: the `http` client, `Result`, error keys, parsing, server actions, route handlers, and env. Call the Skill tool with `agent-craft:conventions` for the rules that apply to all code, unless it is already loaded.

## Gates

- **No files before the operation contract (step 2) is confirmed**, as this service's section of the task's plan.
- **No `fetch`, headers, `try/catch`, or timeout in a service.** The `http` client owns them.
- **No throw crosses into the UI.** Expected failures return `{ data: null, error: { code } }`.
- **No DTO type outside the file that parses it.**
- **No `process.env` outside `env.ts`.**
- **No base service class, generic repository, client factory, or per-feature `http` wrapper.**

## 1. Inspect the repo

Find and reuse what exists: `types/result.ts`, `lib/http.ts`, `env.ts`, `lib/error-copy.ts` (or the i18n `errors` section), and sibling services in the same feature. The project's `CLAUDE.md` names them under `## agent-craft` once `/agent-craft:setup` has run. Match their location and naming. Create a missing shared file once, from its template (step 4).

## 2. Define the operation contract

| Item | Example |
| --- | --- |
| Operation | `fetchInvoice(id)` |
| Caller | server component, query, or client form (decides service vs action, and server-only or not, step 3) |
| Success shape | `Invoice` (domain type), or `null` |
| Input schema | zod schema, type via `z.infer` |
| Error keys | `SharedErrorKey \| 'INVOICE_NOT_FOUND' \| 'INVOICE_FETCH_FAILED'` |
| External system | REST endpoint, DB, vendor SDK |

The contract is this service's section of the task's plan (`${CLAUDE_PLUGIN_ROOT}/skills/conventions/references/plan.md`).

## 3. Pick the file

- **Reads** (called by a server component or a query): `services/<entity>.ts`.
- **Mutations called from the client**: `actions/<verb>-<entity>.ts` with `'use server'`. The action validates its input and calls `http` itself. It moves the call into `services/` only when a second caller needs it, or when the response needs a parser with its own tests (a `'use server'` file may export only async functions).
- **Route handlers**: guards at the top, then the call (step 7).
- **A service runs where its caller runs**: on the server, and in the browser when a client query calls it. Which side `http` lives on is settled once per repo:
  - **Both sides**, as the template is written. The base URL is a public env value, and the repo's auth lookup works in the browser too. A single service that must stay on the server (a secret, a database) starts with `import 'server-only'`.
  - **Server only**, when the backend is private or auth reads cookies or a secret. `lib/http.ts` itself starts with `import 'server-only'` and reads a server env value. Client code gets data as a Server Component prop and writes through a server action. A client query reads from one of the app's own route handlers, through a second http file for the app's origin (`lib/app-http.ts`).

## 4. Shared files — once per repo

`types/result.ts`, `lib/http.ts`, and `lib/error-copy.ts`. What a service needs from them:

```ts
// types/result.ts
export interface ResultError<K extends string> {
  code: K;
  meta?: Record<string, string | number>;
}

export type Result<T, K extends string> =
  | { data: T; error: null }
  | { data: null; error: ResultError<K> };

// lib/http.ts — every fetch in the app goes through here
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
```

- `http(path, options)` never throws. It resolves to `Result<unknown, SharedErrorKey | K>`: `data` is `unknown` on purpose, because the service parses it with its schema, and `null` on a 204. It adds the auth headers and a 10-second timeout, turns a 401 and a 429 into their shared keys, and logs a thrown fetch as `Error in http <METHOD> <path>::`.
- **A missing file is copied, not written.** The three files are real code under `${CLAUDE_PLUGIN_ROOT}/templates/`, at the same relative paths. Copy the one the repo lacks, then point its imports at the repo's alias, `env`, and auth lookup. Read a template only to create or change that file.
- A second backend with different auth is a second file (`lib/billing-http.ts`), copied from `lib/http.ts`. Two copies of 60 readable lines beat a configurable factory.
- No automatic retries. If one is ever needed: idempotent methods only, with a max attempt count.
- JSON only. Blob, CSV, and streaming responses get their own function.

## 5. Write the service

```ts
// services/invoice.ts — everything about invoice I/O, top to bottom
import { z } from 'zod';
import { http, type SharedErrorKey } from '@/lib/http';
import type { Result } from '@/types/result';

export type InvoiceErrorKey =
  | SharedErrorKey
  | 'INVOICE_NOT_FOUND'
  | 'INVOICE_FETCH_FAILED'
  | 'INVOICE_RESPONSE_INVALID';

export type InvoiceStatus = 'paid' | 'open';

export interface Invoice {
  id: string;
  amount: number;
  issuedAt: Date;
  status: InvoiceStatus;
}

// the vendor's shape — it never leaves this file
const invoiceDtoSchema = z.object({
  invoice_id: z.string(),
  amount_cents: z.number(),
  issued_at: z.string(),
  state: z.enum(['PAID', 'OPEN']),
});

type InvoiceDto = z.infer<typeof invoiceDtoSchema>;

export const parseInvoice = (dto: InvoiceDto): Invoice => ({
  id: dto.invoice_id,
  amount: dto.amount_cents / 100,
  issuedAt: new Date(dto.issued_at),
  status: dto.state === 'PAID' ? 'paid' : 'open',
});

export const fetchInvoice = async (id: string): Promise<Result<Invoice, InvoiceErrorKey>> => {
  const res = await http(`/invoices/${id}`, {
    method: 'GET',
    fallbackKey: 'INVOICE_FETCH_FAILED',
    notFoundKey: 'INVOICE_NOT_FOUND',
  });
  if (res.error) return res;

  const dto = invoiceDtoSchema.safeParse(res.data);
  if (!dto.success) {
    console.error('Error in fetchInvoice::', dto.error);
    return { data: null, error: { code: 'INVOICE_RESPONSE_INVALID' } };
  }

  return { data: parseInvoice(dto.data), error: null };
};
```

- **The schema is the DTO type.** No hand-written DTO interface beside it.
- **Parse once.** The parser is the only place a wire value becomes a domain value (date strings to `Date`, cents to `number`, vendor enums to a union). Nothing downstream re-parses; an `Invalid Date` at a read site means fix the parser. Display formatting is the view's job (`${CLAUDE_PLUGIN_ROOT}/skills/conventions/references/state.md`).
- **Name parsers for what they do**: `parseInvoice` inbound, `formatInvoiceRow` outbound. Plain functions, no mapper classes.
- **A service wrapping a non-HTTP SDK** keeps its own `try/catch`, logs with `console.error('Error in <fn>::', error)`, and returns `errorKeyFromException(error)`, exported by `lib/http.ts`.

## 6. Error keys

- An error key is a SCREAMING_SNAKE string literal. Each operation declares its union in the file that produces it (`InvoiceErrorKey` above). The transport keys (`SharedErrorKey`) live in `lib/http.ts`.
- **Name the reason when you know it** (`INVOICE_NOT_FOUND` on a 404). The operation catch-all (`INVOICE_FETCH_FAILED`) is only for unknown reasons. No `_FAILED` suffix on a reason key.
- Keys are a wire contract: reorganizing translation files never renames a key.
- `meta` carries interpolation values only (`{ maxSizeMb: 10 }`), never messages or vendor payloads.
- **Two kinds of failure, two channels.** A programmer error (a missing required argument, a broken invariant) throws with a developer-facing message. An expected failure returns `{ data: null, error: { code } }`. Keys are only for the second kind.
- **Copy resolves from the key at render time**, in one place. i18n apps use a flat `errors` section: ``t(`errors.${error.code}`, error.meta)``. Single-language apps use one exhaustive record, so a key without copy is a compile error:

```ts
// lib/error-copy.ts — the one place keys become words
export type ErrorKey = SharedErrorKey | InvoiceErrorKey | ContactErrorKey;

export const errorCopy: Record<ErrorKey, string> = {
  // …the four shared keys the template starts with
  INVOICE_NOT_FOUND: 'That invoice does not exist.',
  INVOICE_FETCH_FAILED: 'Could not load the invoice.',
  INVOICE_RESPONSE_INVALID: 'Could not load the invoice.',
  CONTACT_INVALID: 'Check the highlighted fields.',
  CONTACT_SUBMIT_FAILED: 'Could not send your message.',
};
```

- No user-facing error string anywhere else.

## 7. Server actions and route handlers

```ts
'use server';

// actions/submit-contact.ts
import { http, type SharedErrorKey } from '@/lib/http';
import type { Result } from '@/types/result';
import { contactSchema, type ContactValues } from '@/features/contact/lib/contact-schema';

export type ContactErrorKey = SharedErrorKey | 'CONTACT_INVALID' | 'CONTACT_SUBMIT_FAILED';

export const submitContact = async (
  values: ContactValues,
): Promise<Result<null, ContactErrorKey>> => {
  const parsed = contactSchema.safeParse(values); // the client is untrusted, even our own form
  if (!parsed.success) return { data: null, error: { code: 'CONTACT_INVALID' } };

  const res = await http('/contact', {
    method: 'POST',
    body: parsed.data,
    fallbackKey: 'CONTACT_SUBMIT_FAILED',
  });

  return res.error ? res : { data: null, error: null };
};
```

The schema lives in the feature's `lib/` because the form and the action both import it.

A route handler guards at the top in plain view, then delegates. No `withAuth(handler)` wrapper. It answers a failure with an RFC 9457 problem: `application/problem+json`, the same `status` in the body as on the response, a short developer-facing `title`, and the error key as the `code` extension member. The client shows copy from `code`, never `title`. Success sends the data itself, not a `Result`:

```ts
// app/api/orders/route.ts
const problem = (status: number, title: string, code: OrderErrorKey) =>
  Response.json(
    { title, status, code },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );

export const POST = async (request: Request) => {
  const session = await getSession(request);
  if (!session) return problem(401, 'Not signed in', 'UNAUTHORIZED');

  const body = orderSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return problem(400, 'Invalid order', 'ORDER_INVALID');

  const order = await createOrder(session.userId, body.data);
  if (order.error) return problem(502, 'Order not created', order.error.code);

  return Response.json(order.data, { status: 201 });
};
```

## 8. Env

One typed, zod-validated `env.ts` (`@t3-oss/env-nextjs` or the repo's equivalent). `process.env` appears nowhere else, except in a tool's config file (`next.config.ts`). A value the browser reads is a client variable (`NEXT_PUBLIC_…`).

## 9. Tests

Parser tests sit next to the service (`services/invoice.test.ts`), fed with real-shaped DTOs. Don't unit-test the `http` wiring.

## 10. Verify

- `rg "fetch\(|AbortSignal|process\.env" <feature>` returns nothing (non-HTTP SDK services excepted).
- `rg "<DtoSchemaName>|<DtoTypeName>" <feature>` matches only the service file and its test.
- `rg "throw " <feature>/services <feature>/actions` returns only programmer-error guards.
- Every `Result` from this operation is checked with `if (res.error)` before `res.data` is read.
- A reader follows call site → action or service → `http` without a third file.
- The repo's `typecheck`, `lint`, and `test` scripts pass.
