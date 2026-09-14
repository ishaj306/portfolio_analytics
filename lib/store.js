// The entire database is one append-only text file, one JSON event per line.
// For a personal portfolio's traffic this is more than enough — and you can
// literally open it and read your data. Swap this module for Postgres/SQLite
// if you ever outgrow it (the rest of the app only calls append/readAll).

import { appendFile, readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'

export function createStore(file) {
  async function append(evt) {
    const dir = dirname(file)
    if (!existsSync(dir)) await mkdir(dir, { recursive: true })
    await appendFile(file, JSON.stringify(evt) + '\n')
  }

  async function readAll() {
    if (!existsSync(file)) return []
    const raw = await readFile(file, 'utf8')
    const out = []
    for (const line of raw.split('\n')) {
      if (!line) continue
      try {
        out.push(JSON.parse(line))
      } catch {
        /* skip a torn line rather than crash the dashboard */
      }
    }
    return out
  }

  return { append, readAll }
}
