# Portfolio Analytics

A tiny, privacy-first analytics layer for the portfolio — so I can say, honestly,
*"it isn't just pretty; I measure what people actually interact with."*

No framework. No database engine. No dependencies. One Node file serving an
ingest endpoint and an on-brand dashboard, with events stored as plain lines in a
text file you can open and read.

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
  (Vercel / Cloudflare), computed upstream; the server never sees the IP.
- No full user-agent stored — only a coarse device/browser class.
- No third parties. Your data stays in `data/events.jsonl`.

## Run it

```bash
npm run seed     # optional: fill with 30 days of demo data to see the dashboard
npm start        # dashboard at http://localhost:4000
```

`npm run dev` restarts on file changes. Change the port with `PORT=5000 npm start`.

## Connect it to the portfolio

Add one line to the portfolio (e.g. in `app/layout.tsx`, inside `<body>`):

```html
<script defer src="http://localhost:4000/track.js"></script>
```

Once the analytics service is deployed, point it at the deployed host instead:

```html
<script defer src="https://YOUR-ANALYTICS-HOST/track.js" data-endpoint="https://YOUR-ANALYTICS-HOST"></script>
```

`track.js` auto-detects clicks by destination — GitHub links, the resume link,
and any `/projects/<slug>` link — so no per-link wiring is needed. For anything
custom, add `data-ev="event_name"` to an element.

## Deploying

The store writes to a local file, so host it somewhere with a persistent disk and
a long-running process — **Render, Railway, Fly.io, or any small VPS** all work
with zero changes (`npm start`).

On a **serverless** host (like Vercel) the filesystem is ephemeral, so swap
`lib/store.js` for a real store — its whole surface is just `append(evt)` and
`readAll()`, so a Postgres or SQLite (e.g. Turso) version is a few lines. Set
`SELF_HOSTS` to your portfolio domains so internal navigation isn't counted as a
referral.

## Files

```
server.js            HTTP server: /api/collect, /api/stats, static dashboard
lib/enrich.js        device / referrer-source / country derivation
lib/store.js         the append-only JSONL store (swap this to scale)
lib/aggregate.js     events -> dashboard numbers (pure function)
public/index.html    the dashboard
public/dashboard.js  dashboard rendering
public/track.js      the ~1 KB snippet that lives on the portfolio
seed.js              optional demo-data generator
```
