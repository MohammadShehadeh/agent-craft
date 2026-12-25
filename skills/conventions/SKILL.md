---
name: conventions
description: House style for TypeScript, React, and Next.js — readability red lines, the Power of Ten rules, and a map of every other rule. Use before writing, editing, or reviewing any .ts or .tsx file, however small the change.
---

# agent-craft Conventions

The rules in this file apply to every line of code. Each topic rule is written in exactly one place; the table at the end says where.

## Red lines

- **Traceability budget: two files.** A reader understands a function or component by opening at most two other files. Shared infrastructure the whole repo uses (`Result`, the `http` client, `env`, `cn`, error copy, UI primitives) doesn't count. Over budget means the structure is wrong: inline it, colocate it, or pass the data directly.
- **Duplication over the wrong abstraction.** Two similar blocks are fine. A function that needs a flag, an options bag, or a type parameter to serve two callers is two functions. Moving existing code to a shared file when a second file imports it is fine; unifying similar code into a new abstraction waits for the third identical case.
- **Simple over clever.** If a reviewer has to think to see that it works, rewrite it.
- **Written for humans.** Names say the business meaning (`isEligibleForRenewal`, not `flag2`). Comments say why, never what.
- **Focused directories, focused files.** Every directory and file has one job its name states, and a boundary you can see in the import path. The layout rules are in the `agent-craft:feature` skill.

## Reading shape

- **Dependency order.** A file reads top to bottom with nothing used before it's defined: private pieces above the export that uses them. An export and the private pieces only it uses form one group; pieces shared by several groups go above all of them.
- **Paragraphs.** A function body is written in paragraphs, one per step: guard, load, decide, act, return. One blank line between steps, none inside a step, never two in a row. A guard sits in the paragraph of the value it checks. The final `return` is its own paragraph unless the whole function is one step. The shape of the function shows before any line is read.
- **Braces follow the line.** An `if`, `for`, or `while` that fits on one line, condition and statement together, takes no braces: `if (!session) return unauthorized;`. Everything else takes braces: a body of two or more statements, or one statement too long to share the line with its condition. A body never sits unbraced on the next line. An `if`/`else` chain is all braced or all unbraced.

```ts
export const archiveMessage = async (messageId: string): Promise<Result<null, ArchiveErrorKey>> => {
  const session = await getSession();
  if (!session) return { data: null, error: { code: 'UNAUTHORIZED' } };

  const message = await fetchMessage(messageId);
  if (message.error) return message;
  if (message.data.ownerId !== session.userId) {
    return { data: null, error: { code: 'ARCHIVE_FORBIDDEN' } };
  }

  if (message.data.isArchived) {
    revalidatePath('/inbox');
    return { data: null, error: null };
  }

  const archived = await saveArchive(messageId);
  if (!archived.error) revalidatePath('/inbox');

  return archived;
};
```

## NASA's Power of Ten, for TypeScript and React

Gerard Holzmann's rules for safety-critical code at NASA/JPL, adapted from C. Where a rule doesn't translate literally, the adaptation keeps its purpose: code you can verify by reading it.

1. **Simple control flow.** Guard clauses and early returns; the happy path stays unindented and there is no `else` after a `return`. No nested ternaries. No recursion except over data that is itself a bounded tree. Exceptions signal programmer errors, never control flow. The single allowance: a `queryFn` throws `QueryError` to hand an expected failure to the query cache (`references/state.md`).
2. **Every loop, retry, and wait has a fixed bound.** No `while (true)`. A retry has a max attempt count, polling has a stop condition, every request has a timeout, a page-walking loop has a max page count.
3. **Build once, then don't mutate.** What never changes (`Intl` formatters, zod schemas, lookup maps) is created once at module scope, not per call or per render. Shared data is never mutated: copy, then change (`[...rows].sort(...)`). No module-level `let`.
4. **A function fits on one screen: 60 lines at most**, components included. Split a longer one by responsibility into private pieces in the same file. A file holds one concept; when the concept outgrows its file, it becomes a directory (`agent-craft:feature` skill), never a second concept in the same file.
5. **Check assumptions in code, not in comments.** Untrusted input (request bodies, API responses, URL params, storage) is parsed with zod before use. An invariant is a guard that throws a developer-facing message. A `switch` over a union ends in an exhaustive `never` check.
6. **Declare everything at the smallest scope.** A value lives in the block that uses it; a helper, type, or constant in the file that uses it; state in the lowest component that owns it; a file in the feature that uses it. Promote one level only when a second consumer appears, when a decision has to move to be tested (Tests, below), or when its concept becomes a directory (rule 4).
7. **Check every return value.** Read `result.data` only after `if (result.error)` has returned. No floating promises; a promise deliberately not awaited is marked `void`.
8. **No metaprogramming.** No decorators, no `eval` or `new Function`, no behavior looked up by a string built at runtime (``handlers[`on${event}`]``). No `as` casts except `as const`: narrow with a check or a schema; if a library type forces a cast, comment why. Conditional and mapped types only where a declared type can't express the shape.
9. **One level of indirection.** Call the function you mean. No factories that return functions (`createHttp(config)`), no higher-order functions or components that wrap behavior (`withAuth(handler)`), no function, hook, or action whose whole body forwards to another of the repo's own (`http.get` wrapping `http`), no barrel files, no re-exports: import every symbol from the file that defines it. Passing a callback one level (`onSelect`, `rows.map(parseRow)`) is fine. The one allowed re-export adds a directive the source lacks (`components/motion.ts` adding `'use client'`).
10. **Zero warnings.** TypeScript `strict`, no `any`, no `@ts-ignore`; a lint disable carries a comment saying why. The repo's `typecheck`, `lint`, and `test` scripts pass before work is called done. The plugin's ESLint template holds the rules a linter can check; `/agent-craft:setup` adds them to the repo.

## Precedence

- **A rule the repo documents wins.** What its `CLAUDE.md` or lint config says overrides the rule here.
- **What the repo already has for a job is used, not duplicated**: where features live, the path alias, the formatter, the test runner, the UI layer, and the shared layers (`http`, `Result`, error copy, `format*` helpers). A second copy of a shared layer is worse than either. The repo wins over any example path here.
- **A habit the repo doesn't document is not a rule.** Barrels, enums, or default exports in old code don't license new ones. New and changed code follows these conventions; old code is left alone.

## How to work

1. **Know the repo first.** The project's `CLAUDE.md` may list its scripts, alias, layout, UI layer, and shared layers under `## agent-craft`. Trust that block and inspect only what it leaves out or marks `unknown`, and update a line your change makes wrong. Without the block, inspect all of it, and tell the user once that `/agent-craft:setup` records it for every later session.
2. **Read the rules for every area the task touches** (table below) before planning: the rule file, or the skill.
3. **Plan, then confirm, once.** `references/plan.md` is the procedure: one plan and one stop per task, however many skills the task loads.
4. **Make surgical changes.** Every changed line traces to the request. Leave neighboring code alone.
5. **Self-review.** Run the repo's `typecheck`, `lint`, and `test`, then walk `references/review-checklist.md` over your diff and fix what it finds.

## Tests

- Use the repo's runner (Vitest + Testing Library when none is set). A test sits next to the file it tests (`invoice.test.ts`).
- Test decisions (parsers, calculators, query builders), not component wiring. `describe('<subject>')` + `it('should …')`. A `describe` block is a list of cases: the 60-line limit applies to each `it`, not to the block.
- Keep decisions (pure functions) apart from actions (I/O, state, toasts) so a decision tests without mocks. A decision stays in the file that uses it. It moves to the feature's `lib/` when a second file needs it, or when it needs a test of its own and its file can't export it (a component file, a `'use server'` file). A service's parser stays in the service, which exports it.
- Formatting follows the repo's formatter; when unset: single quotes, semicolons, 2-space indent, 100-column lines. Reading shape is a rule, not formatting.

## Where each rule lives

| You are about to… | Read |
| --- | --- |
| plan a task | `references/plan.md` |
| name files or identifiers, write types | `references/typescript.md` |
| write or restyle a component, pick a UI primitive, add a client boundary | `references/components.md` (the `agent-craft:component` skill to design a new one) |
| write a hook, hold state, derive a list view, add optimistic UI or context | `references/state.md` |
| build a form | the `agent-craft:form` skill |
| call an API, DB, or SDK; add a server action or route handler; add error keys | the `agent-craft:service` skill |
| add a page, route, layout, or metadata | the `agent-craft:nextjs-page` skill |
| start a feature, create a folder or package, split a file into a directory | the `agent-craft:feature` skill |
| investigate a bug | the `agent-craft:debug` skill |
| review a diff | `references/review-checklist.md` |
