# Planning

The one planning procedure. `/agent-craft:plan` runs it, and "How to work" in the `agent-craft:conventions` skill requires it.

## The plan

1. **Restate the task as verifiable targets.** "Add validation" becomes "these inputs are rejected with these error keys, covered by these tests".
2. **State assumptions.** If the request is ambiguous, ask. Say "I don't know" instead of guessing.
3. **List the change set.** Each file that changes and why it traces to the request, plus an out-of-scope list of related-looking files and behaviors that stay untouched.
4. **Propose the simplest approach.** No speculative abstraction. If a simpler approach than the one implied exists, say so.
5. **Check the traceability budget.** For each new function or component, name the files a reader will need to open. More than two (not counting shared infrastructure) means the plan needs a flatter shape.
6. **Define done as commands.** The repo's own scripts with expected results (`pnpm typecheck` exits 0, the test command passes including N new tests, `rg` for the old pattern returns nothing).
7. **Name the stop conditions.** The assumptions the plan rests on; if one turns out false during implementation, stop and report.

## One plan, one stop

- **Load first.** Before writing the plan, load the skill for every area the task touches (the table in `agent-craft:conventions`). The `feature`, `form`, and `service` skills each say what their section of the plan holds.
- **Present the plan once**, concisely, and wait for confirmation. A feature with a form that calls a new action is one plan with three sections and one confirmation.
- **A section a confirmed plan already holds is not presented again** when its skill loads.
- **A second stop has two causes only**: a stop condition fires mid-work, or the confirmed plan turns out to lack a section.
