import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deviceFromUA, sourceFromReferrer, countryFromHeaders } from '../lib/enrich.js'

test('deviceFromUA: classifies common user agents', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
  assert.deepEqual(deviceFromUA(iphone), { type: 'mobile', os: 'iOS', browser: 'Safari' })
  const edge = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36 Edg/120.0'
  assert.deepEqual(deviceFromUA(edge), { type: 'desktop', os: 'Windows', browser: 'Edge' })
  assert.deepEqual(deviceFromUA(''), { type: 'desktop', os: 'Other', browser: 'Other' })
})

test('sourceFromReferrer: maps known hosts, self hosts and junk', () => {
  assert.deepEqual(sourceFromReferrer(''), { source: 'Direct', host: '' })
  assert.deepEqual(sourceFromReferrer('not a url'), { source: 'Direct', host: '' })
  assert.equal(sourceFromReferrer('https://www.linkedin.com/feed/').source, 'LinkedIn')
  assert.equal(sourceFromReferrer('https://www.google.co.in/').source, 'Google')
  assert.equal(sourceFromReferrer('https://isha.vercel.app/x', ['isha.vercel.app']).source, 'Internal')
  assert.deepEqual(sourceFromReferrer('https://example.org/a'), { source: 'example.org', host: 'example.org' })
})

test('countryFromHeaders: prefers platform headers, treats XX/missing as Local', () => {
  assert.equal(countryFromHeaders({ 'x-vercel-ip-country': 'in' }), 'IN')
  assert.equal(countryFromHeaders({ 'cf-ipcountry': 'XX' }), 'Local')
  assert.equal(countryFromHeaders({}), 'Local')
})
