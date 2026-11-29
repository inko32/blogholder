# blogholder

Personal website: powered by a Cloudflare Worker, with content stored in a private GitHub repo. The core uses only the standard fetch API, so it migrates seamlessly to Bun/Node.

[Chinese](README_CN.md)

## Structure

```
worker.js     Cloudflare entry (only wires up config)
bun.js        Bun entry (`bun run bun.js`, starts a server automatically)
node.js       Node entry (optional, reuses bun.js config)
src/
  app.js          Routing + handlers (the core, runtime-agnostic)
  markdown.js     Minimal Markdown + frontmatter (swap for marked if needed)
  templates.js    Templates = plain functions, overridable via createApp({templates})
  flatten.js      flattenResource: inlines same-origin css/js referenced by HTML
  source-github.js  Content source: GitHub private repo (branch=web_root)
  source-fs.js      Content source: local directory (for Bun/Node, not in Worker bundle)
web_root/     Sample content (used when running locally)
test/smoke.js Smoke test: `node test/smoke.js`
```

## Decoupling key: the content source interface

```js
source.get(path)  // -> { body, type } | null   case-insensitive, path starts with /
source.list(dir)  // -> [web paths...]           one level deep
```

Any storage (R2 / KV / D1 / database…) can be plugged in by implementing these two methods; pass it via `createApp({ source })`.

## Deploy to Cloudflare Worker

```bash
npm i
# Edit wrangler.toml: GH_OWNER / GH_REPO / SITE_NAME
npx wrangler secret put GH_TOKEN   # fine-grained PAT, Contents:read only
npm run deploy
```

Local Worker debugging: `npm run dev` (put the token in `.dev.vars`, already gitignored).

## Migrate to Bun (or Node)

```bash
WEB_ROOT=./web_root bun run bun.js   # serve from local directory
bun run bun.js                       # or omit WEB_ROOT to read from GitHub via GH_*
node node.js                         # Node works too
```

Zero changes needed: the core depends only on standard `fetch`/`Request`/`Response`.

## Site rules

| Path | Behavior |
| --- | --- |
| `/` | `blog/home.md` + **home template** (reuses blog rendering, different css/layout) |
| `/blog/` | `blog/index.md` + auto post list (sorted by frontmatter `date` desc; `home`/`index` hidden) |
| `/blog/:slug` | `blog/:slug.md` + blog template; `home`/`index` return 404 |
| `/qsl/` | `qsl/index.html` |
| `/qsl/:callsign` | `qsl/:callsign.html`, **case-insensitive**; falls back to `qsl/404.html` + 404 |
| `/index`, `/index.html` | 301 to `/` ("redirect to home" done server-side) |
| `/xxx` | `web_root/xxx.html` |
| Paths with extensions | Static passthrough (`/assets/*`, favicon…), Content-Type by extension |

All HTML responses go through `flattenResource`: same-origin `<link rel=stylesheet>` / `<script src>` are inlined. No cache headers are hardcoded; add `cache-control` in the handler if needed.

## Notes

- The GitHub git tree index is cached for 60s per isolate/process (`TTL` at top of `source-github.js`); newly pushed content takes up to 60s to go live
- The contents API has a 1MB per-file limit; put large files (images/card scans) in R2/object storage and reference them by URL in html
- QSL case-insensitivity is implemented via the tree index (GitHub) / directory fallback matching (fs); both sources behave identically
