#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  source "$HOME/.nvm/nvm.sh"
fi
export WRANGLER_HIDE_BANNER=true
caffeinate -i node start-live-host.mjs
