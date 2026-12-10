// Round-trips events through the real libSQL store using a throwaway file DB
// in a directory that does not exist yet (as on a fresh clone).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = await mkdtemp(join(tmpdir(), 'pa-store-'))
const dbPath = join(dir, 'nested', 'test.db').replaceAll('\\', '/')
process.env.TURSO_DATABASE_URL = `file:${dbPath}`
delete process.env.TURSO_AUTH_TOKEN

const { append, readAll } = await import('../lib/store.js')

after(() => rm(dir, { recursive: true, force: true }).catch(() => {}))

test('store: creates the DB directory and round-trips events', async () => {
  const t = new Date().toISOString()
  await append({
    t,
    type: 'pageview',
    visitorId: 'v1',
    path: '/projects/acadflow',
    project: 'acadflow',
    device: { type: 'mobile', os: 'iOS', browser: 'Safari' },
    source: 'Direct',
    referrerHost: '',
    country: 'IN',
  })
  const all = await readAll()
  assert.equal(all.length, 1)
  assert.equal(all[0].t, t)
  assert.equal(all[0].project, 'acadflow')
  assert.deepEqual(all[0].device, { type: 'mobile', os: 'iOS', browser: 'Safari' })

  const none = await readAll({ sinceMs: Date.now() + 60_000 })
  assert.equal(none.length, 0)
})
