# Privacy Policy — agent-craft

**agent-craft collects no data.**

This plugin consists entirely of static files: skills and an agent definition in markdown, and templates a project can copy. It has no hooks and no MCP servers, nothing in it runs when you install it or during a session, and it makes no network requests. The code under `templates/` runs only in a project that copies it. `scripts/` and `package.json` are checks for developing the plugin itself. The `/agent-craft:setup` skill runs only when you call it, and may install `eslint` and `typescript-eslint` with your package manager after you confirm.

- It does not collect, store, or transmit any personal information, usage data, or telemetry.
- It does not read or send your code anywhere. All processing happens inside your own Claude Code session, governed by [Anthropic's privacy policy](https://www.anthropic.com/legal/privacy).
- The plugin has no server-side component and no third-party services.

Questions: open an issue at [github.com/MohammadShehadeh/agent-craft](https://github.com/MohammadShehadeh/agent-craft/issues).
