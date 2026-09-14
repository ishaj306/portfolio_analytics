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
    if (req.query && req.query.debug) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.status(500).send(
        JSON.stringify({
          error: String(e && e.message),
          hasUrl: Boolean(process.env.TURSO_DATABASE_URL),
          hasToken: Boolean(process.env.TURSO_AUTH_TOKEN),
          urlScheme: (process.env.TURSO_DATABASE_URL || '').split(':')[0] || null,
          stack: String((e && e.stack) || '').split('\n').slice(0, 5),
        })
      )
    } else {
      res.status(500).end()
    }
  }
}
