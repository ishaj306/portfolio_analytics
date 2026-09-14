// Generate plausible demo data so you can see the dashboard before the real
// site starts sending events. Safe to run repeatedly; delete data/events.jsonl
// to start clean.  Run:  npm run seed

import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createStore } from './lib/store.js'
import { deviceFromUA, sourceFromReferrer } from './lib/enrich.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const store = createStore(join(__dirname, 'data', 'events.jsonl'))

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const weighted = (pairs) => {
  const total = pairs.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * total
  for (const [v, w] of pairs) if ((r -= w) < 0) return v
  return pairs[0][0]
}

const PROJECTS = ['hasta-mudra', 'acadflow', 'pawn-to-queen', 'kathak-journal', 'website-redesign']
const REFERRERS = [
  ['', 5], // Direct
  ['https://www.linkedin.com/feed/', 6],
  ['https://www.google.com/', 5],
  ['https://github.com/ishaj306', 3],
  ['https://www.instagram.com/', 2],
  ['https://t.co/', 1],
]
const UAS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
]
const COUNTRIES = [['IN', 10], ['US', 4], ['GB', 2], ['DE', 1], ['AE', 1], ['CA', 1]]

const store_append = async (evt) => store.append(evt)

async function run() {
  const now = Date.now()
  let n = 0
  for (let day = 29; day >= 0; day--) {
    const sessions = 3 + Math.floor(Math.random() * 8)
    for (let s = 0; s < sessions; s++) {
      const vid = 'seed-' + Math.random().toString(36).slice(2, 10)
      const ua = pick(UAS)
      const ref = weighted(REFERRERS)
      const country = weighted(COUNTRIES)
      const base = now - day * 86400000 - Math.floor(Math.random() * 80000000)
      const { source, host } = sourceFromReferrer(ref, ['isha-gold.vercel.app', 'localhost'])
      const device = deviceFromUA(ua)

      const emit = async (type, path, extra = {}) => {
        await store_append({
          t: new Date(base + Object.keys(extra).length * 1000 + n * 37).toISOString(),
          type,
          visitorId: vid,
          path,
          device,
          source,
          referrerHost: host,
          country,
          ...extra,
        })
        n++
      }

      await emit('pageview', '/')
      // Some sessions browse into projects.
      const depth = weighted([[0, 3], [1, 4], [2, 2], [3, 1]])
      const seen = new Set()
      for (let i = 0; i < depth; i++) {
        const slug = pick(PROJECTS)
        if (seen.has(slug)) continue
        seen.add(slug)
        await emit('project_click', '/', { project: slug })
        await emit('pageview', `/projects/${slug}`)
        if (Math.random() < 0.4) await emit('github_click', `/projects/${slug}`, { label: `github.com/ishaj306/${slug}` })
      }
      if (Math.random() < 0.18) await emit('resume_download', '/', { label: 'drive.google.com/resume' })
    }
  }
  console.log(`Seeded ${n} events across 30 days into data/events.jsonl`)
}

run()
