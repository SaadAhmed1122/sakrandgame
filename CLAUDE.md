@AGENTS.md

## Claude Code only

- Agents are in `.claude/agents`, project skills in `.claude/skills`. Plugins and marketplaces are declared in `.claude/settings.json`, Context7 in `.mcp.json`. `bash scripts/setup_ai.sh` installs what is missing.
- For a feature or a change that touches more than one area, use the `update-game` skill. Before saying that something works, use `verify-game`. To find code, use `code-map`.
- A file that several agents would need belongs to the lead: this session.
