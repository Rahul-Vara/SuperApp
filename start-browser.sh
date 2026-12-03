#!/usr/bin/env bash
set -euo pipefail

if [ -d "$HOME/.nvm/versions/node/v22.23.4/bin" ]; then
  export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$PATH"
fi

exec node "$(dirname "$0")/scripts/run-browser.mjs" "$@"

