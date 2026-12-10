// Vercel serverless function — aggregated stats for the dashboard.
// Mirrors the local server's /api/stats.

import { readAll } from '../lib/store.js'
import { aggregate } from '../lib/aggregate.js'
import { parseDays } from '../lib/params.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  try {
    const days = parseDays(req.query && req.query.days)
    const events = await readAll({ sinceMs: Date.now() - days * 86400000 })
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.status(200).send(JSON.stringify(aggregate(events, { days })))
  } catch (e) {
    // Details go to the server log (Vercel → Logs) only. The public response
    // stays generic: never echo env-derived data (DB host, token claims) or
    // internal error text to an unauthenticated caller.
    console.error('stats error:', (e && e.message) || e)
    res.status(500).end()
  }
}
