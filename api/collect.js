// Vercel serverless function — event ingest. Mirrors the local server's
// /api/collect, sharing the same lib. On Vercel, the visitor's country arrives
// in the `x-vercel-ip-country` header (computed at the edge; the IP is never
// exposed to this code).

import { append } from '../lib/store.js'
import { deviceFromUA, sourceFromReferrer, countryFromHeaders } from '../lib/enrich.js'

const SELF_HOSTS = (process.env.SELF_HOSTS || 'isha-gold.vercel.app,isha.vercel.app,localhost')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

const str = (v, n) => (v == null ? '' : String(v).slice(0, n))

function readBody(req) {
  return new Promise((resolve) => {
    // Vercel may have already parsed the body.
    if (req.body != null && req.body !== '') {
      return resolve(typeof req.body === 'string' ? req.body : JSON.stringify(req.body))
    }
    let b = ''
    req.on('data', (c) => {
      b += c
      if (b.length > 10_000) req.destroy()
    })
    req.on('end', () => resolve(b))
    req.on('error', () => resolve(''))
  })
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).end()

  try {
    const p = JSON.parse((await readBody(req)) || '{}')
    const path = str(p.path, 200)
    const { source, host } = sourceFromReferrer(str(p.referrer, 400), SELF_HOSTS)
    await append({
      t: new Date().toISOString(),
      type: str(p.type, 40) || 'event',
      visitorId: str(p.visitorId, 64),
      path,
      project: p.project ? str(p.project, 80) : path.match(/\/projects\/([^/?#]+)/)?.[1],
      label: p.label ? str(p.label, 200) : undefined,
      device: deviceFromUA(str(p.ua, 400)),
      source,
      referrerHost: host,
      country: countryFromHeaders(req.headers),
    })
    res.status(204).end()
  } catch {
    res.status(400).end()
  }
}
