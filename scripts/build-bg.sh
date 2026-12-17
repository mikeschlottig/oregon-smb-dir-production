#!/usr/bin/env bash
# Run the full build under the project's Node (22 via nvm), detached-safe.
# Usage: bash scripts/build-bg.sh [npm-script]   (default: build) → log at /tmp/osd-<script>.log
set -e
script="${1:-build}"
cd "$(dirname "$0")/.."
# Node 22.22.2: nvm (Linux hosts) or fnm (the Mac), whichever is installed.
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
  . "$NVM_DIR/nvm.sh"
  nvm use --delete-prefix v22.22.2 --silent
elif command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash)"
  fnm use --install-if-missing 22.22.2 >/dev/null
else
  echo "neither nvm nor fnm found; install Node 22.22.2" >&2; exit 1
fi
echo "node $(node -v) · pnpm run $script · $(date -u +%Y-%m-%dT%H:%M:%SZ)"
pnpm run "$script" || { rc=$?; echo "BUILD_EXIT=$rc $(date -u +%Y-%m-%dT%H:%M:%SZ)"; exit $rc; }
echo "BUILD_EXIT=0 $(date -u +%Y-%m-%dT%H:%M:%SZ)"
