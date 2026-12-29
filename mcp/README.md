# MCP server for oregonsmbdirectory.com

Lets AI assistants (Claude, ChatGPT, Gemini) search the directory and show result cards. It is read-only, has no
sign-in, and is its own Cloudflare Worker (`oregonsmbdirectory-mcp`), so it cannot break the site.

**Not deployed.** The planned address is `https://mcp.oregonsmbdirectory.com/mcp`.

## How it fits together

```
src/data/businesses/*.json ─► publication-gates.ts ─► getBusinesses()     the site's own code, unchanged
                                                          │
                              scripts/export-listings.ts ◄┘
                                          ▼
                              src/generated/listings.json   checked, sorted, not committed
                                          ▼
                              src/core  ─►  src/worker  ─►  assistant
                                            src/widget  ─►  result cards
```

| To change | Edit |
|---|---|
| A tool's inputs or outputs | `src/contracts/directory.ts` |
| The fields taken from a listing | `src/contracts/listings-file.ts` and `scripts/export-listings.ts` |
| Result order | `src/core/order.ts`, the only place it is decided |
| Search words | `src/core/search.ts` |
| What assistants are told | `INSTRUCTIONS` in `src/worker/mcp.ts` |
| Cards | `src/ui/`, `src/widget/` |

Listing data is never edited here. Change it in the site as usual; this folder reads it at build time, so a listing
change reaches assistants only after this Worker is deployed again.

## Tools

- `find_businesses`: by city or region, industry, type of business, or name. Up to 10 results, with the true total.
- `get_business`: one listing by id (`city/industry/slug`).
- `compare_businesses`: two or three, side by side.
- `get_city_snapshot`: number of listings by industry for a city or region.

## Decisions

- **Order:** Google rating adjusted for number of reviews, `(reviews × rating + 5 × 3) ÷ (reviews + 5)`, unrated last.
  It is the formula oregon-plumbers.com uses. Payment cannot reach it: the editorial policy says payment does not
  purchase a ranking.
- **"Listed under", not "located in":** some listings have an address outside the city they are listed under.
- **Trades:** roofing, electrical, plumbing, HVAC and auto repair use the site's `serviceSelectionPolicies.ts`, so
  "plumber" leaves out supply stores here too.
- **Own `package.json`:** the MCP SDK needs Zod 4, and the site uses Zod 3.
- **Logs:** tool name and result count only, never what was asked.

## Run and check

```bash
cd mcp
pnpm install
pnpm run check        # generate, then types
pnpm test             # generate, then unit tests
pnpm run test:e2e     # real Worker: 20 fixed questions, protocol, cards in a browser (light, dark, phone)
pnpm run compare:site ../dist/index.json    # every field of every listing against a site build
pnpm run dev          # http://localhost:8789/mcp
```

The build stops if a city, industry or service is unknown, an id repeats, or a listing carries a field that is not in
the contract.

Deploying (`pnpm run deploy`) creates the `mcp.` address on the domain. After it, run `pnpm run compare:site`, which
checks against the live site.
