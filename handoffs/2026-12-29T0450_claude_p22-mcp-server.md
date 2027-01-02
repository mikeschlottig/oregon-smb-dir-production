# Handoff — P22 MCP server for AI assistants, phase 1 (2026-12-29 04:50 UTC, Claude Opus 5.6)

## Open
1. **Not deployed, not merged.** Deploying creates `mcp.oregonsmbdirectory.com` and needs Mike's yes (P22.5).
2. **Not tried in a real assistant.** Cards are tested with the official MCP Apps host library in Chromium only (P22.6).
3. **A listing change needs two deploys** once this is live: the site, then `mcp/`. `scripts/deploy-bg.sh` does not
   deploy `mcp/`.
4. **Copy rule conflict, still Mike's call** (item 4 of the previous handoff): the cards say "Google rating", the same
   words the live listing pages use. If the site drops the word, change `mcp/src/ui/labels.ts` too.
5. Items 1 to 3 of `2026-12-17T0115_claude_p21-claimed-enriched.md` were not touched.

## Done
`mcp/` added (start at `mcp/README.md`). One site file changed: `tsconfig.json` excludes `mcp`.
The build ran on Node 22.22.2 with `pnpm run build`, not `scripts/build-bg.sh`: this cloud machine has neither nvm nor
fnm, which the script needs. Same steps, same Node version.
