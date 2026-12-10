// Event store backed by libSQL / Turso.
//
// Local dev needs no account: with no env vars set it writes to a local SQLite
// file (data/local.db). In production set TURSO_DATABASE_URL (libsql://…) and
// TURSO_AUTH_TOKEN and the same code talks to Turso's cloud — so this one file
// works both on your laptop and on Vercel.
//
// Client choice matters on serverless: the pure-HTTP `@libsql/client/web`
// build has no native bindings (so it runs on Vercel), but only speaks to a
// remote URL. The default build is used locally for `file:` URLs.
//
// The rest of the app only uses append() and readAll().

import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

let _clientPromise
function getClient() {
  if (_clientPromise) return _clientPromise
  _clientPromise = (async () => {
    const url = process.env.TURSO_DATABASE_URL || 'file:./data/local.db'
    const authToken = process.env.TURSO_AUTH_TOKEN
    const remote = /^(libsql|https?|wss?):/i.test(url)
    if (!remote) {
      // SQLite won't create missing parent directories (fresh clone has no data/).
      const path = url.replace(/^file:/i, '')
      if (path && path !== ':memory:') await mkdir(dirname(path), { recursive: true })
    }
    const { createClient } = remote
      ? await import('@libsql/client/web')
      : await import('@libsql/client')
    return createClient(authToken ? { url, authToken } : { url })
  })()
  // Don't cache a failure: let the next request retry instead of failing forever.
  _clientPromise.catch(() => {
    _clientPromise = undefined
  })
  return _clientPromise
}

let _ready
function ready() {
  if (!_ready) {
    _ready = (async () => {
      const client = await getClient()
      await client.execute(`
        CREATE TABLE IF NOT EXISTS events (
          id             INTEGER PRIMARY KEY AUTOINCREMENT,
          t              TEXT NOT NULL,
          type           TEXT,
          visitor_id     TEXT,
          path           TEXT,
          project        TEXT,
          label          TEXT,
          device_type    TEXT,
          device_os      TEXT,
          device_browser TEXT,
          source         TEXT,
          referrer_host  TEXT,
          country        TEXT
        )
      `)
      return client
    })()
    _ready.catch(() => {
      _ready = undefined
    })
  }
  return _ready
}

export async function append(evt) {
  const client = await ready()
  await client.execute({
    sql: `INSERT INTO events
      (t, type, visitor_id, path, project, label, device_type, device_os, device_browser, source, referrer_host, country)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      evt.t,
      evt.type ?? null,
      evt.visitorId ?? null,
      evt.path ?? null,
      evt.project ?? null,
      evt.label ?? null,
      evt.device?.type ?? null,
      evt.device?.os ?? null,
      evt.device?.browser ?? null,
      evt.source ?? null,
      evt.referrerHost ?? null,
      evt.country ?? null,
    ],
  })
}

/** Read events, optionally only those on/after `sinceMs` (keeps queries small). */
export async function readAll({ sinceMs } = {}) {
  const client = await ready()
  const sql = sinceMs
    ? 'SELECT * FROM events WHERE t >= ? ORDER BY t'
    : 'SELECT * FROM events ORDER BY t'
  const args = sinceMs ? [new Date(sinceMs).toISOString()] : []
  const rs = await client.execute({ sql, args })
  return rs.rows.map((r) => ({
    t: r.t,
    type: r.type,
    visitorId: r.visitor_id,
    path: r.path,
    project: r.project,
    label: r.label,
    device: { type: r.device_type, os: r.device_os, browser: r.device_browser },
    source: r.source,
    referrerHost: r.referrer_host,
    country: r.country,
  }))
}
