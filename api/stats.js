// Vercel serverless function — aggregated stats for the dashboard.
// Mirrors the local server's /api/stats.

import { readAll } from '../lib/store.js'
import { aggregate } from '../lib/aggregate.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  try {
    const raw = (req.query && req.query.days) || '30'
    const days = Math.min(365, Math.max(1, parseInt(raw, 10) || 30))
    const events = await readAll({ sinceMs: Date.now() - days * 86400000 })
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.status(200).send(JSON.stringify(aggregate(events, { days })))
  } catch (e) {
    // Add ?debug=1 to see the real error instead of Vercel's generic 500.
    // Decodes only the token's public JWT claims (never the signature/secret)
    // to compare the token against the URL — the classic 401 mismatch.
    if (req.query && req.query.debug) {
      const url = process.env.TURSO_DATABASE_URL || ''
      const token = process.env.TURSO_AUTH_TOKEN || ''
      let urlHost = ''
      try {
        urlHost = new URL(url.replace(/^libsql:/i, 'https:')).host
      } catch {}
      const parts = token.split('.')
      let claims = null
      try {
        claims = JSON.parse(Buffer.from(parts[1] || '', 'base64url').toString('utf8'))
      } catch {}
      const now = Math.floor(Date.now() / 1000)
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.status(500).send(
        JSON.stringify({
          error: String(e && e.message),
          urlHost,
          tokenLen: token.length,
          tokenParts: parts.length, // 3 = a JWT (a DB token); other = wrong type
          tokenClaims: claims, // exp / iat / permissions / db, no secret
          tokenExpired: claims?.exp ? claims.exp < now : null,
        })
      )
    } else {
      res.status(500).end()
    }
  }
}
