// Vercel serverless function — aggregated stats for the dashboard.
// Mirrors the local server's /api/stats.

import { readAll } from '../lib/store.js'
import { aggregate } from '../lib/aggregate.js'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  const raw = (req.query && req.query.days) || '30'
  const days = Math.min(365, Math.max(1, parseInt(raw, 10) || 30))
  const events = await readAll({ sinceMs: Date.now() - days * 86400000 })
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.status(200).send(JSON.stringify(aggregate(events, { days })))
}
