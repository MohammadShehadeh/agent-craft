---
name: review
description: Review the working tree's changes, or the files given, against the agent-craft conventions in a fresh context, and report each violation with its file, line, and rule.
argument-hint: "[files, or empty for the working tree's changes]"
disable-model-invocation: true
---

Start the `agent-craft:conventions-reviewer` agent with the Agent tool, so the review runs in a context that didn't write the code. Give it:

- **What to review**: $ARGUMENTS. When that is empty, tell the agent to use its default.
- **The task**: one sentence saying what the change was for, taken from this conversation. When the conversation doesn't say, tell the agent so.

Relay its findings and verdict as it wrote them. Don't apply fixes unless asked.

If the Agent tool isn't available, review in this context instead: read `${CLAUDE_PLUGIN_ROOT}/agents/conventions-reviewer.md` and do what it says. Its paths start at the plugin root, the folder that holds `agents/`.
