# agent-craft

House conventions for TypeScript, React, and Next.js, packaged for Claude Code. The goal is code you can understand without jumping between files: a two-file traceability budget, flat call stacks, and NASA's [Power of Ten](https://spinroot.com/gerard/pdf/P10.pdf) rules adapted to TypeScript.

## Install

One step, on Claude Code 2.1.275 or later:

```text
/plugin install agent-craft --marketplace MohammadShehadeh/agent-craft
```

Or in two:

```text
/plugin marketplace add MohammadShehadeh/agent-craft
/plugin install agent-craft@agent-craft
```

The skills depend on `agent-craft:conventions`, and they read each other's rule files through `${CLAUDE_PLUGIN_ROOT}`. Install them together as the plugin.

## Set up a repo

Run this once in each project:

```text
/agent-craft:setup
```

It records the project's scripts, layout, and shared layers in its `CLAUDE.md`, so no later session has to look them up, and it adds the rules a linter can check to the project's ESLint config. It shows you every change and waits for your go-ahead before writing.

## Update

The plugin has no version number: an install tracks this repo's commits. Auto-update is off by default for third-party marketplaces, so pull changes yourself:

```text
claude plugin update agent-craft@agent-craft
```

To turn auto-update on, open `/plugin`, go to **Marketplaces**, and select `agent-craft`.

## What's inside

Skills load on their own when a task matches; the three with a slash command run only when you call them.

| Path | What it holds |
| --- | --- |
| `skills/conventions/SKILL.md` | The red lines, reading shape (dependency order, paragraphs, braces), the Power of Ten rules, precedence, how to work, tests, and a map of where every other rule lives |
| `skills/conventions/references/plan.md` | The one planning procedure: one plan and one confirmation per task |
| `skills/conventions/references/typescript.md` | Naming and types |
| `skills/conventions/references/components.md` | Components, compound components, flat trees, client boundaries, shadcn/ui, styling, icons, accessibility, UX states |
| `skills/conventions/references/state.md` | Hooks, status unions, the query cache, list derivations, formatting, optimistic UI, context |
| `skills/conventions/references/review-checklist.md` | The review checks in order, the rule file for each, and the output format |
| `skills/service/` | `http` client, `Result`, error keys, parsing, server actions, route handlers, env |
| `skills/form/` | Forms: schema first, controls, Field markup, submit |
| `skills/nextjs-page/` | Pages, sections, routing, metadata |
| `skills/feature/` | Feature planning, folder layout and boundaries, packages |
| `skills/component/` | Designing a new component |
| `skills/debug/` | Reproduce → localize → gather → trace → blast radius → verify |
| `skills/plan/` | `/agent-craft:plan [task]`: verifiable targets and done criteria before code |
| `skills/review/` | `/agent-craft:review [files]`: review a diff in a fresh context |
| `skills/setup/` | `/agent-craft:setup`: record a repo's facts in its `CLAUDE.md` and add the lint rules |
| `agents/conventions-reviewer.md` | The reviewer subagent: `@agent-agent-craft:conventions-reviewer` |
| `templates/CLAUDE.md` | A minimal project `CLAUDE.md`, with the block `/agent-craft:setup` fills in |
| `templates/eslint.config.mjs` | The rules a linter can enforce, as an ESLint flat config |
| `templates/types/result.ts` | The `Result` type |
| `templates/lib/http.ts` | The one `http` client |
| `templates/lib/error-copy.ts` | The record that turns error keys into copy |
| `templates/lib/query-error.ts` | The error a query function throws to hand an error key to the query cache |

Each rule is written in exactly one file. Workflow skills hold their own topic's rules and load `agent-craft:conventions` for the rest.

## Develop

`.claude/CLAUDE.md` lists the invariants this repo keeps. Check them before committing:

```sh
npm install
npm run check
npm run validate
```

`npm run check` runs the invariant script, then type-checks and lints `templates/`. `npm run validate` runs `claude plugin validate` and fails on every warning except the missing `version`, which is deliberate. To try a change before pushing, start a session with `claude --plugin-dir .`.

## License

MIT © Mohammad Shehadeh. See [LICENSE.md](LICENSE.md).
