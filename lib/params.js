// Shared request-parameter parsing for the local server and the Vercel functions.

/**
 * Parse the `?days=` range for /api/stats. Anything missing or non-numeric
 * falls back to 30; numbers are clamped to 1..365. Never returns NaN, so a bad
 * query string can't turn into an Invalid Date further down.
 */
export function parseDays(raw, fallback = 30) {
  const n = parseInt(raw ?? '', 10)
  if (!Number.isFinite(n)) return fallback
  return Math.min(365, Math.max(1, n))
}
