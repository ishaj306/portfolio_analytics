// Turn the flat event log into the numbers the dashboard shows.
// Pure function of (events, options) — easy to test, easy to reason about.

const projectSlug = (p) => {
  const m = (p || '').match(/\/projects\/([^/?#]+)/)
  return m ? m[1] : null
}

const rank = (map) =>
  Object.entries(map)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)

const groupBy = (events, key) => {
  const g = {}
  for (const e of events) {
    const v = key(e) || 'Unknown'
    g[v] = (g[v] || 0) + 1
  }
  return rank(g)
}

export function aggregate(events, { days = 30 } = {}) {
  const since = Date.now() - days * 86400000
  const ev = events.filter((e) => new Date(e.t).getTime() >= since)

  const visitors = new Set(ev.map((e) => e.visitorId).filter(Boolean)).size
  const pageviews = ev.filter((e) => e.type === 'pageview').length
  const githubClicks = ev.filter((e) => e.type === 'github_click').length
  const resumeDownloads = ev.filter((e) => e.type === 'resume_download').length

  // Project engagement, two ways: clicks into a project, and views of its page.
  const clicks = {}
  for (const e of ev.filter((e) => e.type === 'project_click')) {
    const k = e.project || 'unknown'
    clicks[k] = (clicks[k] || 0) + 1
  }
  const views = {}
  for (const e of ev.filter((e) => e.type === 'pageview')) {
    const s = projectSlug(e.path)
    if (s) views[s] = (views[s] || 0) + 1
  }
  const projectClicks = rank(clicks)
  const projectViews = rank(views)

  // Pageviews per day across the whole range, for the sparkline.
  const timeline = []
  const idx = {}
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)
    idx[date] = timeline.length
    timeline.push({ date, count: 0 })
  }
  for (const e of ev.filter((e) => e.type === 'pageview')) {
    const key = (e.t || '').slice(0, 10)
    if (key in idx) timeline[idx[key]].count++
  }

  return {
    rangeDays: days,
    totalEvents: ev.length,
    totals: { visitors, pageviews, githubClicks, resumeDownloads },
    mostViewed: projectViews[0]?.name || null,
    projectClicks,
    projectViews,
    sources: groupBy(ev, (e) => e.source),
    devices: groupBy(ev, (e) => e.device?.type),
    browsers: groupBy(ev, (e) => e.device?.browser),
    geography: groupBy(ev, (e) => e.country),
    timeline,
  }
}
