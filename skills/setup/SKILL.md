---
name: setup
description: Set up a repo for agent-craft, once. Records its scripts, layout, and shared layers in the project CLAUDE.md and adds the agent-craft ESLint rules to its lint config.
disable-model-invocation: true
---

Set this repo up for agent-craft. Run it once per repo, and again when the repo's layout or tooling changes.

## 1. Explore

Read the repo; don't ask the user what a file can answer. Find each item, with its path or value:

- **Scripts**: the package manager, and the `typecheck`, `lint`, and `test` commands.
- **Path alias** (`@/*`) and the source root it maps to.
- **Feature home**: `features/<name>/`, or route folders under `app/`.
- **Shared layers**: the `Result` type, `env`, error copy (an `errorCopy` record or an i18n `errors` section), `format*` helpers, and the `http` client with the side it runs on (both sides, or the server only).
- **UI layer** and icon library.
- **Server state**: the query cache library, if any.
- **Forms**: the form library, and whether fields use `register` or `Controller`.
- **React Compiler**: on or off.
- **Routes config**: the typed routes file, if any.
- **Test runner**.
- **Lint**: the linter and its config file. For ESLint with a flat config, also which rules of `${CLAUDE_PLUGIN_ROOT}/templates/eslint.config.mjs` it already has.
- **Project instructions**: `CLAUDE.md` at the root, or `.claude/CLAUDE.md`.

Write `none` for what the repo doesn't have. Keep `unknown` only for what you could not determine.

## 2. Confirm

Present what you found and what you will change: the `## agent-craft` block, the lint rules to add, any package to install, and that violations already in the code get recorded as a baseline, not fixed. Wait for confirmation. This is the only stop.

## 3. Add the lint rules

Pick the one case that fits:

- **ESLint with a flat config.** Merge the template's blocks into the repo's config file, after its own blocks. Don't register a plugin or parser the config already registers. A rule the repo already sets keeps the repo's setting, with one exception: a rule whose value is a list (`no-restricted-syntax`, `no-restricted-globals`, `@typescript-eslint/naming-convention`). A later block replaces such a list instead of adding to it, so put the repo's entries and the template's into one list, in every block that sets the rule.
- **No linter at all.** Check that `typescript-eslint` supports the repo's TypeScript version; if it doesn't, this is the last case. Otherwise copy the template to the repo root as `eslint.config.mjs`, install `eslint` and `typescript-eslint` with the repo's package manager, and add a `lint` script.
- **Anything else** (a legacy `.eslintrc`, Biome, oxlint). Change nothing, record the rules as not installed, and go to step 4.

When rules went in:

1. Adjust the globs at the top of the repo's copy to its layout.
2. Run the lint script. A file "not found by the project service" belongs in a tsconfig's `include` or in the config's `ignores`.
3. Record the violations already in the code as a baseline: run the lint command with `--suppress-all`. It writes `eslint-suppressions.json`, which gets committed. The lint script then passes, old code is untouched, and a new violation still fails. If the repo's ESLint doesn't know the flag, turn each violated rule off for the old paths in one override block instead.
4. Prove a rule bites. Write a `.ts` file in the source root, under a name no file has yet, that declares an `enum`. Lint that one file, see the error, and delete the file. A rule that has never failed is not known to be on.

## 4. Write the block

The block's lines are in `${CLAUDE_PLUGIN_ROOT}/templates/CLAUDE.md`. Fill in each one, the lint line from what step 3 did.

- **No project instructions file**: create `CLAUDE.md` at the root from the template.
- **One without a `## agent-craft` heading**: append the block, and add the line that points to `agent-craft:conventions` when the file has none.
- **One with the heading**: replace that section only.

Leave the rest of the file as it is.

## 5. Report

What the block says, which lint rules are on, which were left out and why, and how many violations the baseline holds for each rule.
