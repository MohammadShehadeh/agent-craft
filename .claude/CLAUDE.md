# agent-craft

A Claude Code plugin: skills, one reviewer agent, and templates that hold house conventions for TypeScript, React, and Next.js. A model reads the text in `skills/` and `agents/` while working in someone else's repo, and every line costs context there. Write for that reader.

## Layout

- `skills/`: one folder per skill. `conventions` holds the rules that apply to all code and, under `references/`, one file per topic.
- `agents/conventions-reviewer.md`: the reviewer subagent.
- `templates/`: files a project copies. Its `CLAUDE.md`, the ESLint config, and the shared files under `lib/` and `types/`.
- `scripts/check.mjs`: the invariants below, as far as a script can check them.
- `scripts/validate-plugin.mjs`: `claude plugin validate`, failing on every warning except the missing `version`.

## Invariants

- **One home per rule.** A rule is written in exactly one file. Every other file points to it and none restates it. Search for a rule before adding it.
- **The checklist is an index.** `skills/conventions/references/review-checklist.md` names rule files and never restates a rule. A new rule file gets a row there.
- **Examples obey the rules.** Code in a skill follows every rule the skills state, reading shape and the 100-column limit included. Code a project copies whole is a real file in `templates/`, so `tsc` and ESLint check it. A skill that quotes a declaration from a template quotes it word for word.
- **A mechanical rule gets a lint rule.** When a linter can check a rule, add it to `templates/eslint.config.mjs` and to the last table of the checklist. The skill states the rule; the template enforces it.
- **Pointers.** A skill or agent file names a file outside its own folder with the `${CLAUDE_PLUGIN_ROOT}` prefix, and a file inside it by relative path. A `references/` file is read as plain text with nothing substituted, so it names siblings by filename, other skills' files relative to `skills/`, and a template by its path from the plugin root (`templates/lib/http.ts`). To depend on another skill, write "Call the Skill tool with" and the skill's name.
- **Descriptions.** A model-invoked skill's `description` says what the skill does, then when to use it in a sentence that starts with "Use", in 250 characters or fewer, with no angle brackets and no colon followed by a space. Its job is to trigger the skill, not to summarize it. `plan`, `review`, and `setup` are user-invoked, so no other skill can call them: a skill that needs one tells the user to run it.
- **One stop per task.** A skill adds its section to the one plan (`skills/conventions/references/plan.md`). None adds a confirmation of its own.
- **No `version` in the manifests.** Without one, installs track commits, and every push to `main` is a release.
- **No lockfile at the root.** Claude Code runs a package install for every user of a plugin that ships a `package.json` and a lockfile side by side. `.npmrc` stops npm from writing one; `package.json` pins exact versions instead.
- **The README lists everything.** Each skill, the agent, and each template has a row in its table.

## Before committing

```sh
npm run check
npm run validate
```

`npm run check` runs the invariant script, type-checks `templates/`, and lints it with its own config. `npm run validate` needs the `claude` CLI. Don't run `claude plugin validate --strict` by hand: it fails on the missing `version`, which is deliberate. To try a change in a session before pushing, start one with `claude --plugin-dir .`.
