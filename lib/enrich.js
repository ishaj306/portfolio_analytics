// Derive coarse, non-identifying facts from a request.
// We deliberately never store the raw user-agent, referrer URL, or IP —
// only the aggregate class each one falls into.

/** Coarse device class from a user-agent string. */
export function deviceFromUA(ua = '') {
  let type = 'desktop'
  if (/ipad|tablet|playbook|silk|kindle|(android(?!.*mobi))/i.test(ua)) type = 'tablet'
  else if (/mobi|iphone|ipod|android.*mobi|windows phone|iemobile/i.test(ua)) type = 'mobile'

  let os = 'Other'
  if (/windows/i.test(ua)) os = 'Windows'
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS'
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS'
  else if (/android/i.test(ua)) os = 'Android'
  else if (/linux/i.test(ua)) os = 'Linux'

  let browser = 'Other'
  if (/edg\//i.test(ua)) browser = 'Edge'
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera'
  else if (/chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = 'Chrome'
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = 'Safari'
  else if (/firefox\//i.test(ua)) browser = 'Firefox'

  return { type, os, browser }
}

// Known referrers grouped into a friendly source name.
const SOURCE_MAP = [
  [/(^|\.)google\./, 'Google'],
  [/(^|\.)bing\./, 'Bing'],
  [/duckduckgo\./, 'DuckDuckGo'],
  [/(^|\.)yahoo\./, 'Yahoo'],
  [/(^|\.)ecosia\./, 'Ecosia'],
  [/linkedin\.|lnkd\.in/, 'LinkedIn'],
  [/instagram\.|l\.instagram/, 'Instagram'],
  [/t\.co$|twitter\.|(^|\.)x\.com/, 'X / Twitter'],
  [/facebook\.|(^|\.)fb\./, 'Facebook'],
  [/(^|\.)github\./, 'GitHub'],
  [/t\.me$|telegram/, 'Telegram'],
  [/reddit\./, 'Reddit'],
  [/(^|\.)youtube\.|youtu\.be/, 'YouTube'],
]

/** Turn a referrer URL into a friendly source + bare host. */
export function sourceFromReferrer(ref = '', selfHosts = []) {
  if (!ref) return { source: 'Direct', host: '' }
  let host = ''
  try {
    host = new URL(ref).hostname.replace(/^www\./, '')
  } catch {
    return { source: 'Direct', host: '' }
  }
  if (selfHosts.includes(host)) return { source: 'Internal', host }
  for (const [re, name] of SOURCE_MAP) if (re.test(host)) return { source: name, host }
  return { source: host, host }
}

/**
 * Country from the hosting platform's geo header (Vercel / Cloudflare set
 * these upstream from the edge — we never see or store the IP itself).
 * Local runs have no such header, so they read as 'Local'.
 */
export function countryFromHeaders(headers = {}) {
  const c =
    headers['x-vercel-ip-country'] ||
    headers['cf-ipcountry'] ||
    headers['x-country'] ||
    ''
  return c && c !== 'XX' ? String(c).toUpperCase() : 'Local'
}
