#!/usr/bin/env bash
# Deploy dist/ to the oregonsmbdirectory-site Worker under the project's Node.
# Usage: setsid nohup bash scripts/deploy-bg.sh "message" > /tmp/osd-deploy.log 2>&1 < /dev/null &
set -e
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
echo "node $(node -v) · commit $(git rev-parse --short HEAD) · $(date -u +%Y-%m-%dT%H:%M:%SZ)"
pnpm exec wrangler whoami 2>&1 | grep -iE "logged in|email|account" | head -3
pnpm exec wrangler deploy --message "${1:-$(git log -1 --format=%s)} ($(git rev-parse --short HEAD))"
echo "DEPLOY_EXIT=0 $(date -u +%Y-%m-%dT%H:%M:%SZ)"
