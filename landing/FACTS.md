# FACTS — oregon-smb-directory landing page

Every number, name, path, route and version on `landing/index.html` has a row here. Each command was run on 2026-11-24 with absolute paths. The aggregate script prints counts only (no names, emails or phones).

| # | claim on the page | value | command you ran | output excerpt |
|---|---|---|---|---|
| 1 | Live site at oregonsmbdirectory.com answers | 200 | `curl -s -o /dev/null -w '%{http_code}\n' https://oregonsmbdirectory.com/` | `200` |
| 2 | Product name | Oregon SMB Directory | `sed -n 2p /home/mikes/oregon-smb-directory/src/styles/tokens.css` | `   Oregon SMB Directory — Design Tokens` |
| 3 | Business listings in the data | 10,168 | `node /home/mikes/delegation/results/20261124-021706-hk-landing-oregon-smb-directory-shots/facts.mjs` | `records=10168` |
| 4 | Business data files | 161 | same as row 3 | `data_files=161` |
| 5 | City and niche groups | 29 | same as row 3 | `city_or_niche_slugs=29` |
| 6 | Named categories | 12 | same as row 3 | `named_categories=12` |
| 7 | Files with no category in the filename | 17 files, 397 listings | same as row 3 | `files_without_category=17` / `records_without_category=397` |
| 8 | Listings that carry a rating | 10,149 | same as row 3 | `rating_listings=10149` |
| 9 | Mean rating across rated listings | 4.59 | same as row 3 | `rating_mean_2dp=4.59` |
| 10 | Review count summed across listings | 2,091,584 across 10,148 listings | same as row 3 | `reviews_sum=2091584` / `review_listings=10148` |
| 11 | Per-category counts in the bar chart | see chart data in the page script | `node /home/mikes/delegation/results/20261124-021706-hk-landing-oregon-smb-directory-shots/facts.mjs chart` | `CHART=[["construction-home-services",2001],["health-medical",1760],...]` (full output in `facts-out.txt` beside the script) |
| 12 | Ratings and review counts come from public Google Maps listings, each showing its date | stated in the project's task log | `grep -n "Ratings and review counts come from public" /home/mikes/oregon-smb-directory/tasks.md` | `462:- [x] D1 Directory / Trust / For machines columns, city + industry link rows, "Ratings and review counts come from public` |
| 13 | Last commit to the project | 777ea8b, 2026-11-21 | `git -C /home/mikes/oregon-smb-directory log -1 --format='%h %ad' --date=short` | `777ea8b 2026-11-21` |
| 14 | Stack: Astro | ^6.2.2 | `jq -r '.dependencies.astro' /home/mikes/oregon-smb-directory/package.json` | `^6.2.2` |
| 15 | Stack: React | ^18.3.1 | `jq -r '.dependencies.react' /home/mikes/oregon-smb-directory/package.json` | `^18.3.1` |
| 16 | Stack: Tailwind CSS | ^3.4.17 | `jq -r '.dependencies.tailwindcss // .devDependencies.tailwindcss' /home/mikes/oregon-smb-directory/package.json` | `^3.4.17` |
| 17 | Stack: Wrangler (Cloudflare) | 4.105.0 | `jq -r '.devDependencies.wrangler // .dependencies.wrangler' /home/mikes/oregon-smb-directory/package.json` | `4.105.0` |
| 18 | Site is served from Cloudflare static assets built to ./dist | ./dist | `grep -n '"directory"' /home/mikes/oregon-smb-directory/wrangler.jsonc` | `    "directory": "./dist",` |
| 19 | A Worker runs only for the first-party analytics relay | /lv-relay/* | `grep -n 'lv-relay' /home/mikes/oregon-smb-directory/wrangler.jsonc` | `    "run_worker_first": ["/lv-relay/*"]` |
| 20 | Relay source file exists | worker/posthog-relay.ts | `test -f /home/mikes/oregon-smb-directory/worker/posthog-relay.ts && echo present` | `present` |
| 21 | Limit: premium listing extras not built yet | dedicated article and SEO/GEO audit per premium listing | `grep -n "Premium extras not built yet" /home/mikes/oregon-smb-directory/handoffs/2026-09-23T0050_claude_owner-listings.md` | `6. **Premium extras not built yet:** dedicated article and SEO/GEO audit per premium listing.` |
| 22 | Limit: price range has no source data | priceRange not filled | `grep -n 'priceRange' /home/mikes/oregon-smb-directory/docs/jsonld-side-by-side-listing-2026-11-21.md` | `17:| \`priceRange\` | \`$$\` | — | gap: no source data |` |
| 23 | Brand colour: pine | #1A3329 | `grep -n -- '--c-pine' /home/mikes/oregon-smb-directory/src/styles/tokens.css` | `  --c-pine: #1A3329;` |
| 24 | Brand colour: copper | #B05526 | `grep -n -- '--c-copper:' /home/mikes/oregon-smb-directory/src/styles/tokens.css` | `  --c-copper: #B05526; /* was #C45E2A ...` |

## Conflicts

- The code-intel index for this project (`/home/mikes/codebase-intel-toolkit/indexes/oregon-smb-directory/codebase_intel_index.json`) is stale. Its header reads "HEAD 0ab75cdb..777ea8bc, 132 files changed, 6 files gone", and it reports 374 files and 183,884 LOC from the old HEAD. The page does not use those figures. The packet only allows building that index when it is missing, so it was not rebuilt.
- No docs-versus-code comparison of the listing count was run. Listing figures come from the data files, which are the code's source of truth.

## Left out

- Contact fields in the business records (email, phone, owner names). Personal data, never shown.
- Line-of-code totals. Only the stale code-intel index gave them, so they are not on the page.
- The `claimed` flag count. Its meaning in the data was not verified, so it is not on the page.
- Any live traffic or conversion number. None was measured.
