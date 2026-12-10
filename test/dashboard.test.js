// Runs public/dashboard.js in a tiny fake DOM and feeds it attacker-shaped
// stats (everything in them originates from the public /api/collect endpoint).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const src = await readFile(new URL('../public/dashboard.js', import.meta.url), 'utf8')
const XSS = '<img src=x onerror=alert(1)>"\''

function run(data) {
  const els = {}
  const el = (id) => (els[id] ??= { innerHTML: '', addEventListener() {} })
  const ctx = {
    document: { getElementById: el, querySelectorAll: () => [] },
    fetch: async () => ({ json: async () => data }),
  }
  vm.runInNewContext(src, ctx)
  return new Promise((r) => setTimeout(() => r(els), 20))
}

test('dashboard: escapes event-derived names before inserting HTML', async () => {
  const row = [{ name: XSS, count: 3 }]
  const els = await run({
    rangeDays: 30,
    totalEvents: 3,
    totals: {},
    mostViewed: XSS,
    timeline: [],
    projectClicks: row,
    projectViews: row,
    sources: row,
    devices: row,
    browsers: row,
    geography: row,
  })
  for (const id of ['feature', 'projectClicks', 'projectViews', 'sources', 'devices', 'browsers', 'geography']) {
    const html = els[id].innerHTML
    assert.ok(!/<img/i.test(html), `${id} contains raw markup: ${html}`)
    assert.ok(/&lt;img/i.test(html), `${id} should contain the escaped text`)
  }
  assert.ok(!els.sources.innerHTML.includes('title="<'), 'title attribute must be escaped')
})
