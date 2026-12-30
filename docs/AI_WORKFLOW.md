# How this game is built with AI

The game was made with Claude Code: one lead session, several specialised agents, and skills that carry working methods. The setup is in this repository, so your changes can be made the same way. You do not need AI to contribute.

## Start

```bash
bash scripts/setup_ai.sh     # once
claude                       # in the project folder
```

Trust the folder and allow the Context7 server when asked. Then describe what you want, for example:

> /update-game Add a mission in which the player brings medicine to a village by motorbike.

**What the script installs.** Three third-party plugins, whose instructions and hooks run on your computer; read their pages first. ECC's hooks are strict: they can stop the first command of a session and ask for reasons. To do without a plugin, set it to `false` in `.claude/settings.local.json`, which stays on your computer. The agents still work without the skills.

**Other tools** (Codex, Cursor and others): `AGENTS.md` holds the rules. The agent and skill files are plain Markdown that you can hand to any assistant.

## What is where

| File | Purpose |
|---|---|
| `AGENTS.md` | Rules for every assistant |
| `CLAUDE.md` | Loads `AGENTS.md` and adds what only Claude Code needs |
| `.claude/agents/` | Ten agents, each with its own files, skills and checks |
| `.claude/skills/` | `update-game` (process), `verify-game` (which tests), `code-map` (finding code) |
| `.claude/settings.json`, `.mcp.json` | Plugins; the Context7 documentation server, without a key |
| `docs/AGENT_BRIEF.md` | Common brief that every agent reads first |
| `docs/SKILL_MATRIX.md` | Record of which agent and skill made what |

## The process

```mermaid
flowchart TD
  R[Request] --> L[Lead session<br>decisions, contract, task split]
  L --> C[src/core/contracts.ts]
  C --> E[Engine]
  C --> U[Interface, effects, sound]
  C --> B[Blender models<br>buildings, landmarks, vehicles, people]
  E --> G[Gameplay]
  G --> J[Lead joins the parts<br>map, renderer, asset packing]
  U --> J
  B --> J
  J --> Q[Checks<br>types, tests, mission bot, browser, budgets]
  Q -->|defect| L
  Q --> D[Done, with a report]
```

Four rules make this work:

1. **Contract first.** Interfaces are written before the code on either side of them.
2. **One owner per file.** Two agents never edit the same file in the same wave, so they can work at the same time.
3. **The simulation knows nothing about the screen.** A bot can therefore play every mission in a test.
4. **A report is not proof.** The lead runs the checks again and looks at the game.

## Agents and their skills

| Agent | Area | Skills it loads |
|---|---|---|
| `sakrand-architect` | Contracts, decisions | ecc:contract-first, ecc:architecture-decision-records |
| `sakrand-engine` | Loop, input, physics, saves | ecc:coding-standards, ecc:typescript-patterns |
| `sakrand-gameplay` | Missions, traffic, people, police | ecc:coding-standards, ecc:typescript-patterns |
| `sakrand-ui` | Interface, effects, sound | impeccable, ecc:accessibility, ecc:make-interfaces-feel-better |
| `sakrand-buildings`, `sakrand-landmarks`, `sakrand-vehicles` | Blender models | ecc:python-patterns |
| `sakrand-characters-props` | People, animation, props, plants | ecc:python-patterns, ecc:blender-motion-state-inspection |
| `sakrand-github` | Issues, contributions, publishing, documents | superpowers:verification-before-completion |
| `sakrand-qa` | Tests, performance | superpowers:verification-before-completion, superpowers:systematic-debugging |

The lead used superpowers:dispatching-parallel-agents, ecc:contract-first and Claude in Chrome for looking at the game.

**How faithful is this?** The roles, file borders and rules are condensed from the briefs of the original agents. Those were general agents with long one-time instructions; the files here are the reusable form. Two differences: the quality agent was planned, but the lead did that work itself, and the Python and testing skills were planned for their agents without a record that they were used.

## Versions used

| Tool | Version |
|---|---|
| Claude Code | 2.1.358, with Claude Opus 5.6 |
| superpowers | 7.0.2 |
| ECC | 2.2.3 |
| impeccable | 4.8.0 |
| graphify (`graphifyy`) | 0.5.6 |
| Blender | 5.1.2 |

The script installs the current plugin versions, which may be newer. The agent files set no model, so they use yours.

## Not included

- Reference photos: they belong to other people. Remodelling a real building needs your own.
- Keys, accounts, hosting configuration, and the private chat history.
