#!/usr/bin/env bash
# Runs a command from the repository root using the Node.js version pinned in .nvmrc.
# Usage: scripts/with-node.sh <command> [args...]
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  nvm use --silent >/dev/null
fi

exec "$@"
