# Listings without rebuilds, and the Astro 7 upgrade — plan and blast radius

V-0.01 · 2026-12-16 · Author: Claude (Opus 5.5) · Owner: Mike · Status: proposal, nothing built

Mike: "content collections allow us to add listings without a full rebuild - THIS is critical for a 10000+ page
website. we should not need to rebuild everytime we update or add a listing … also layout what would need to happen
and the blast radius for upgrading to Astro v7+."

Sources read: Astro docs pinned 2026-10-22 (`~/projects/daley-organics-v2/docs/pinned/astro/`:
`guides_content-collections.mdx`, `guides_upgrade-to_v7.mdx`, `guides_integrations-guide_cloudflare.mdx`,
`reference_configuration-reference.mdx`) and the live caching guide (docs.astro.build/en/guides/caching/, fetched
2026-12-16). Measurements below are from this repo at `4ef47d9`.

## 1. One correction first: which collections avoid the rebuild

There are two kinds of content collection, and only one avoids the rebuild:

| | Build-time collection (`src/content.config.ts`, `getCollection`) | **Live collection** (`src/live.config.ts`, `getLiveEntry`) |
|---|---|---|
| When data is read | at `astro build` | on each request (or cache miss) |
| New listing appears | after a rebuild (faster, because the data store is cached between builds) | **immediately, no rebuild** |
| Needs | nothing extra | an adapter for on-demand rendering (`@astrojs/cloudflare`) |
| Limits | — | no MDX and no image optimization at runtime (listings need neither) |

Blog and research already use build-time collections and should stay that way. **Listings should become a live
collection** backed by D1 and served through the Cloudflare CDN cache. That combination delivers what Mike asked
for: a listing added or edited is live in seconds, with no build.

## 2. What depends on a listing today (the measured blast radius of "no rebuild")

- **Data:** 144 shard files in `src/data/businesses/`, each hand-imported in `src/data/businesses.ts`, read by 22 pages
  with `getStaticPaths`. 10,540 pages are built, about 9,430 of them listing pages.
- **A new listing changes more than its own page:**
  1. its listing page;
  2. its city × industry list and city page (counts, "N of M" comparison sentences);
  3. `/services/…` pages that qualify it;
  4. `sitemap-*.xml`, `/llms-full.txt`, `/index.json`, `/jsonld.json`;
  5. the **Pagefind** search index, which is built from the HTML at build time;
  6. "Related" links on neighbouring listings (`link-graph.ts`).

A live listing page fixes (1) only. Removing the rebuild completely means (2)–(6) must also render on demand, or
move to a scheduled rebuild that no longer blocks publishing.

## 3. Target architecture

```
CloseCraft (verify_site → publish) ──writes──▶ D1 oregonsmbdirectory.listings  (source of truth)
                                         └──▶ cache.invalidate({ tags: ["listing:<slug>", "shard:<city>__<industry>"] })
Browser ─▶ Cloudflare CDN (Cache-Tag) ─miss─▶ Worker (Astro 7 + @astrojs/cloudflare)
                                              ├─ listing / list / sitemap / index.json: on demand, live collection over D1
                                              └─ blog, research, static pages: prerendered as today
```

1. **D1 `listings` table** in the existing `oregonsmbdirectory` database (where `contact_submissions` already lives):
   one row per listing × shard, holding the record JSON plus indexed columns (`shard`, `slug`, `city`, `industry`,
   `title`, `updated_at`). A one-time import loads the 144 shards. **Git stays the audit log:** a nightly job exports
   D1 back to `src/data/businesses/*.json` and commits it, so every change still has a diff and a revert.
2. **Live loader** `src/live.config.ts` → `listings` collection over the D1 binding (`loadEntry` by slug,
   `loadCollection` by shard), returning cache hints (`tags`, `lastModified`).
3. **Pages:** `city/[city]/[industry]/[business].astro`, the city × industry list, the city page and the service pages
   get `export const prerender = false` and read the live collection. They run the **same** `publication-gates.ts`
   (`sanitizeBusiness`, website and rating gates), so nothing unchecked reaches the page.
4. **Cache:** `cache: { provider: cacheCloudflare() }`. Each page calls `Astro.cache.set(entry)` plus
   `{ maxAge: 86400, swr: 3600 }`. Cache hits come straight from the CDN and never invoke the Worker, so 1,000 req/min
   is a cache-hit workload. A miss costs one D1 read.
5. **Write path:** CloseCraft's publish op validates with the rules in `scripts/add-listings.mjs`, which move into a
   shared module, upserts D1, then calls an authenticated `/api/revalidate` endpoint that runs
   `context.cache.invalidate({ tags })`.
6. **Search:** Pagefind cannot see on-demand pages. Listing search moves to a D1 FTS5 endpoint (`/api/search`), and
   Pagefind stays for blog and research. Alternative: keep Pagefind and accept up to 24 h lag from a nightly build.
7. **Sitemap, `index.json`, `llms-full.txt`:** become on-demand endpoints over D1, cached with tag `listings:all`.

## 4. Astro 6 → 7: blast radius

The site is on `astro ^6.2.2` (static, assets-only Worker plus a tiny PostHog relay). CloseCraft and LEVERAGE 360
already run Astro 7 on Cloudflare, so there is prior art for the adapter and config.

| v7 change (upgrade guide) | This repo | Impact | Action |
|---|---|---|---|
| Vite 8 | only `vite.resolve.alias` | low | none expected |
| Rust compiler: unclosed tags are errors; invalid nesting no longer auto-fixed | 161 `.astro` files | **medium, unknown until built** | build; fix each error; `compare-builds.mjs` for silent DOM changes |
| CSS serialization differences | Tailwind output | cosmetic | none |
| Sätteri is the default Markdown processor; remark/rehype need `@astrojs/markdown-remark` | `remarkTopHeadingH2` (one-h1 rule), `rehype-slug` + `rehype-toc` in MDX; `src/lib/rehype-autolink-keywords.ts` is unused | **high if ignored**: heading levels and blog TOCs would silently change | install `@astrojs/markdown-remark`, set `markdown.processor: unified()`; port to Sätteri later |
| `compressHTML` default becomes `'jsx'` (drops whitespace between inline elements) | every page | **medium**: missing spaces between inline elements (badges, "·" separators, links in prose) | set `compressHTML: true` to keep v6 behaviour, then evaluate `'jsx'` separately |
| `src/fetch.ts` reserved | no such file | none | — |
| Removed `@astrojs/db`, transitions internals | not used | none | — |
| Integrations | `@astrojs/react` 5, `@astrojs/mdx` 5, `@astrojs/sitemap`, `astro-pagefind` 2, `@astrojs/check` | **medium**: each needs a v7-compatible release; astro-pagefind is third-party | bump together; if astro-pagefind lags, run the `pagefind` CLI on `dist/` after build |
| Adapter (only for §3) | none today | new | `@astrojs/cloudflare` ≥ 14 (needed for `cacheCloudflare`); `wrangler.jsonc` gains `main` from the adapter, D1 binding, and assets for prerendered pages |

**Proof that nothing changed:** `scripts/compare-builds.mjs` already diffs title, H1, canonical, robots, breadcrumb,
JSON-LD, links and visible stars on every page between two builds. The upgrade is done when it reports zero
differences on all 10,540 pages (or only explained ones), the build gates pass (C01–C18), and
`check-markdown-twins` is clean.

## 5. Phases (each ships alone, each reversible)

| Phase | Work | Done when | Reverse |
|---|---|---|---|
| **A. Astro 7, still static** | bump astro + integrations; `processor: unified()`; `compressHTML: true`; fix compiler errors | compare-builds zero unexplained diffs; gates pass; deployed | revert the commit; redeploy the previous Worker version |
| **B. Adapter + D1 listings, listing pages on demand** | `@astrojs/cloudflare`, D1 table + import, live loader, listing page `prerender=false`, `cacheCloudflare`, `/api/revalidate` | a listing added in D1 is live within seconds with no build; compare-builds on listing pages shows no diff | set `prerender = true` again; static build still works from the shards |
| **C. Aggregates on demand** | list, city and service pages, sitemap, `index.json`, `llms-full.txt`, search endpoint | adding a listing updates its list page, sitemap and search with no build | per page, `prerender = true` |
| **D. CloseCraft publishes directly** | `directory publish` writes D1 and revalidates; PRs become optional; nightly D1 → git export | request → live page with no PR, still audited in git nightly | keep using `open_pr` (it stays) |

## 6. Risks and the assumption that would break this plan

- **The assumption:** that listing pages need nothing that only exists at build time. Today they read
  `rating-evidence.json`, `premiumListings`, `listingBanners`, `dedicatedPages` and `link-graph` at build. Phase B has
  to move those reads to D1, or bundle them as static JSON imported by the Worker (fine at today's sizes).
- **Cold misses after a deploy:** Workers Cache is cleared on deploy by default; the caching guide links the
  configuration to keep it across deploys. Turn that on.
- **SEO:** the same HTML must come out. compare-builds, run against the live on-demand pages, is the gate.
- **Cost:** CDN hits are free of Worker CPU. Misses are one D1 read plus a render, with ~9,430 cacheable listing pages.

## 7. Decision needed from Mike

None to start Phase A: it is a like-for-like upgrade with a byte-diff gate. Phase B changes where listings live
(D1 becomes the source of truth and git becomes the nightly audit log). That is the one structural call, and it
should be Mike's.
