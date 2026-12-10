import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aggregate } from '../lib/aggregate.js'

const now = new Date().toISOString()
const old = new Date(Date.now() - 40 * 86400000).toISOString()

test('aggregate: counts totals, projects and drops events outside the range', () => {
  const events = [
    { t: now, type: 'pageview', visitorId: 'a', path: '/projects/acadflow', source: 'Direct', device: { type: 'desktop', browser: 'Chrome' }, country: 'IN' },
    { t: now, type: 'pageview', visitorId: 'b', path: '/', source: 'LinkedIn', device: { type: 'mobile', browser: 'Safari' }, country: 'US' },
    { t: now, type: 'project_click', visitorId: 'a', project: 'acadflow' },
    { t: now, type: 'github_click', visitorId: 'a' },
    { t: now, type: 'resume_download', visitorId: 'b' },
    { t: old, type: 'pageview', visitorId: 'c', path: '/projects/old' },
  ]
  const r = aggregate(events, { days: 30 })
  assert.equal(r.rangeDays, 30)
  assert.equal(r.totalEvents, 5)
  assert.deepEqual(r.totals, { visitors: 2, pageviews: 2, githubClicks: 1, resumeDownloads: 1 })
  assert.equal(r.mostViewed, 'acadflow')
  assert.deepEqual(r.projectClicks, [{ name: 'acadflow', count: 1 }])
  assert.equal(r.timeline.length, 30)
  assert.equal(r.timeline.at(-1).count, 2)
  assert.ok(r.sources.some((s) => s.name === 'LinkedIn'))
})

test('aggregate: empty input yields zeroed totals and an empty-but-sized timeline', () => {
  const r = aggregate([], { days: 7 })
  assert.equal(r.totalEvents, 0)
  assert.equal(r.mostViewed, null)
  assert.equal(r.timeline.length, 7)
  assert.deepEqual(r.projectClicks, [])
})
