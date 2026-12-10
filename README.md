# Portfolio Analytics

A tiny, privacy-first analytics layer for the portfolio — so I can say, honestly,
*"it isn't just pretty; I measure what people actually interact with."*

One small library (libSQL), a serverless ingest + stats API, and an on-brand
dashboard. Runs locally against a SQLite **file** with zero setup, and deploys to
**Vercel + Turso** (free) — the same code both places.

## What it measures

- **Unique visitors** and **pageviews**
- **Project clicks** and **most-viewed project**
- **GitHub clicks** and **resume opens**
- **Referral source** (Direct / LinkedIn / Google / GitHub / …)
- **Device** and **browser** class
- **Geography** at country level

## What it deliberately does *not* do

- No cookies. The only identifier is a random id kept in the visitor's own
  browser (`localStorage`), first-party and never shared across sites.
- No raw IP addresses — country comes from the host platform's edge header
  (`x-vercel-ip-country`), computed upstream; the server never sees the IP.
- No full user-agent stored — only a coarse device/browser class.
- No third parties. Your data lives in your own SQLite/Turso database.

## Run locally

```bash
npm install
npm run seed     # optional: 30 days of demo data so the dashboard isn't empty
npm start        # dashboard at http://localhost:4000
```

With no env vars set, it writes to a local SQLite file at `data/local.db`.
`npm run dev` restarts on changes. Delete `data/local.db` to start clean.

## Tests

```bash
npm test         # node:test — no extra dependencies
```

Covers the aggregation, enrichment and parameter parsing, the libSQL store
(against a throwaway local file), the `/api/stats` error path, and that the
dashboard HTML-escapes everything that comes from `/api/collect`. CI runs the
suite plus `npm audit --omit=dev` on every push and pull request.

## Troubleshooting

If `/api/stats` returns a 500 on Vercel, open **Vercel → Logs** for the
function: the error message is logged there. The public response is
intentionally a bare 500 and never echoes database URLs, token details or
error text.

## Connect it to the portfolio

Add one line to the portfolio (already wired in `app/layout.tsx`), then set
`NEXT_PUBLIC_ANALYTICS_URL` to this service's URL. `track.js` auto-detects clicks
by destination — GitHub links, the resume link, and any `/projects/<slug>` link —
so no per-link wiring is needed. For anything custom, add `data-ev="event_name"`.

## Deploy to Vercel + Turso

1. **Create a Turso database** (free) at https://turso.tech and grab its URL + a token:
   ```bash
   turso db create isha-analytics
   turso db show isha-analytics --url      # -> TURSO_DATABASE_URL
   turso db tokens create isha-analytics   # -> TURSO_AUTH_TOKEN
   ```
2. **Push this repo to GitHub**, then **import it into Vercel** as a new project.
3. In Vercel → **Settings → Environment Variables**, add:
   - `TURSO_DATABASE_URL` — from step 1
   - `TURSO_AUTH_TOKEN` — from step 1
   - `SELF_HOSTS` — your portfolio domain(s), e.g. `isha-gold.vercel.app`
4. **Deploy.** The dashboard is at the project's URL; `POST /api/collect` and
   `GET /api/stats` are the serverless functions.
5. Back in the **portfolio's** Vercel project, set
   `NEXT_PUBLIC_ANALYTICS_URL = https://<this-project>.vercel.app` and redeploy.

The table is created automatically on first write — no migration step.

## Files

```
api/collect.js       serverless ingest (POST)  — Vercel
api/stats.js         serverless stats (GET)     — Vercel
server.js            local dev server (same routes, for `npm start`)
lib/store.js         libSQL/Turso store — append() / readAll()
lib/enrich.js        device / referrer-source / country derivation
lib/aggregate.js     events -> dashboard numbers (pure function)
lib/params.js        shared ?days= parsing
public/index.html    the dashboard
public/dashboard.js  dashboard rendering
public/track.js      the ~1 KB snippet that lives on the portfolio
vercel.json          serves the dashboard at / on Vercel
seed.js              optional demo-data generator
test/                node:test suite (`npm test`)
```
