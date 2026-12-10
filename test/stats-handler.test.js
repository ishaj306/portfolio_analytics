// The Vercel /api/stats function must never leak configuration on failure.
import { test } from 'node:test'
import assert from 'node:assert/strict'

// A DB path "inside" a regular file: the store can never open it.
process.env.TURSO_DATABASE_URL = 'file:./package.json/x.db'
// A JWT-shaped fake token whose claims must not appear in any response.
const claims = Buffer.from(JSON.stringify({ id: 'secret-db-id', p: 'rw' })).toString('base64url')
process.env.TURSO_AUTH_TOKEN = `eyJhbGciOiJFZERTQSJ9.${claims}.sig`

const { default: handler } = await import('../api/stats.js')

function mockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(k, v) { this.headers[k.toLowerCase()] = v },
    status(c) { this.statusCode = c; return this },
    send(b) { this.body += b; return this },
    end(b) { if (b) this.body += b; return this },
  }
}

test('stats: a store failure returns a bare 500, even with ?debug=1', async () => {
  const origError = console.error
  console.error = () => {} // keep test output clean; logging is expected
  try {
    for (const query of [{}, { debug: '1' }, { debug: '1', days: 'abc' }]) {
      const res = mockRes()
      await handler({ query }, res)
      assert.equal(res.statusCode, 500)
      assert.equal(res.body, '', `body must be empty, got: ${res.body}`)
      assert.ok(!JSON.stringify(res.headers).includes('secret-db-id'))
    }
  } finally {
    console.error = origError
  }
})
