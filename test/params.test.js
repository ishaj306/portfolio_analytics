import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDays } from '../lib/params.js'

test('parseDays: defaults to 30 for missing or non-numeric input', () => {
  assert.equal(parseDays(undefined), 30)
  assert.equal(parseDays(null), 30)
  assert.equal(parseDays(''), 30)
  assert.equal(parseDays('abc'), 30)
})

test('parseDays: clamps to 1..365', () => {
  assert.equal(parseDays('0'), 1)
  assert.equal(parseDays('-5'), 1)
  assert.equal(parseDays('7'), 7)
  assert.equal(parseDays('9999'), 365)
})
