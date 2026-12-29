#!/usr/bin/env bash
# Installs the Claude Code plugins and the code map tool used to build this game. Safe to run again.
# The plugins are third-party software that runs on your computer: read docs/AI_WORKFLOW.md first.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v claude >/dev/null || { echo "Claude Code is missing: https://code.claude.com/docs" >&2; exit 1; }
# ECC is a large repository; the usual limit of two minutes is too short on many connections.
export CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS="${CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS:-900000}"
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace add https://github.com/affaan-m/ECC.git
claude plugin marketplace add pbakaus/impeccable
for p in superpowers@claude-plugins-official ecc@ecc impeccable@impeccable; do claude plugin install "$p" --scope project; done
if command -v uv >/dev/null; then uv tool install graphifyy==0.5.6
else echo "Skipped the code map tool: install uv (https://docs.astral.sh/uv), then run this again."; fi
echo "Done. Start 'claude' in this folder, trust it, and allow the Context7 server."
