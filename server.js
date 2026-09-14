// Tiny analytics server — no framework, no database engine, no dependencies.
//   POST /api/collect   ingest one event (called by track.js on the portfolio)
//   GET  /api/stats     aggregated numbers for the dashboard (?days=7|30|90)
//   GET  /              the dashboard, plus /track.js and other static files
//
// Run:  npm start   (or: node server.js)

import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, extname, normalize } from 'node:path'
import { createStore } from './lib/store.js'
import { aggregate } from './lib/aggregate.js'
import { deviceFromUA, sourceFromReferrer, countryFromHeaders } from './lib/enrich.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 4000)
const SELF_HOSTS = (process.env.SELF_HOSTS || 'isha-gold.vercel.app,isha.vercel.app,localhost')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const store = createStore(join(__dirname, 'data', 'events.jsonl'))

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

const str = (v, n) => (v == null ? '' : String(v).slice(0, n))

async function handleCollect(req, res) {
  cors(res)
  let body = ''
  req.on('error', () => {}) // a torn/aborted request must not crash the server
  req.on('data', (c) => {
    body += c
    if (body.length > 10_000) req.destroy() // ignore anything absurd
  })
  req.on('end', async () => {
    try {
      const p = JSON.parse(body || '{}')
      const path = str(p.path, 200)
      const { source, host } = sourceFromReferrer(str(p.referrer, 400), SELF_HOSTS)
      const evt = {
        t: new Date().toISOString(),
        type: str(p.type, 40) || 'event',
        visitorId: str(p.visitorId, 64),
        path,
        project: p.project ? str(p.project, 80) : projectFrom(path),
        label: p.label ? str(p.label, 200) : undefined,
        device: deviceFromUA(str(p.ua, 400)),
        source,
        referrerHost: host,
        country: countryFromHeaders(req.headers),
      }
      await store.append(evt)
      res.writeHead(204)
      res.end()
    } catch {
      res.writeHead(400)
      res.end()
    }
  })
}

const projectFrom = (path) => path.match(/\/projects\/([^/?#]+)/)?.[1]

async function handleStats(req, res, url) {
  cors(res)
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days') || '30', 10)))
  const events = await store.readAll()
  res.writeHead(200, { 'Content-Type': MIME['.json'] })
  res.end(JSON.stringify(aggregate(events, { days })))
}

async function serveStatic(url, res) {
  const rel = url.pathname === '/' ? '/index.html' : url.pathname
  // Contain path traversal: normalize, then require it stays under /public.
  const publicDir = join(__dirname, 'public')
  const file = normalize(join(publicDir, rel))
  if (!file.startsWith(publicDir)) {
    res.writeHead(403)
    return res.end('Forbidden')
  }
  try {
    const data = await readFile(file)
    cors(res) // so the portfolio can load /track.js cross-origin
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Not found')
  }
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`)
  if (req.method === 'OPTIONS') {
    cors(res)
    res.writeHead(204)
    return res.end()
  }
  if (url.pathname === '/api/collect' && req.method === 'POST') return handleCollect(req, res)
  if (url.pathname === '/api/stats' && req.method === 'GET') return handleStats(req, res, url)
  return serveStatic(url, res)
}

const server = http.createServer((req, res) => {
  // Any error in a single request is logged and answered with a 500 — never
  // allowed to take down the whole process.
  Promise.resolve()
    .then(() => route(req, res))
    .catch((err) => {
      console.error('request error:', err)
      try {
        if (!res.headersSent) res.writeHead(500)
        if (!res.writableEnded) res.end()
      } catch {}
    })
})

// Last line of defence: a stray rejection or throw must not exit the server.
process.on('unhandledRejection', (err) => console.error('unhandledRejection:', err))
process.on('uncaughtException', (err) => console.error('uncaughtException:', err))

server.listen(PORT, () => {
  console.log(`\n  ▲ portfolio-analytics`)
  console.log(`  dashboard   http://localhost:${PORT}`)
  console.log(`  collect     POST http://localhost:${PORT}/api/collect`)
  console.log(`  tracking    <script src="http://localhost:${PORT}/track.js"></script>\n`)
})
