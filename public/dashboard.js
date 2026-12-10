// Fetch aggregated stats and paint the dashboard. Vanilla — no build step.

let days = 30

const $ = (id) => document.getElementById(id)
const fmt = (n) => (n ?? 0).toLocaleString()

// Every name shown here (project slugs, referrer hosts, countries, …) comes from
// the public, unauthenticated /api/collect endpoint, so it is attacker-controlled
// and must be escaped before it goes into innerHTML.
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )

function kpi(n, label) {
  return `<div class="kpi"><div class="n">${fmt(n)}</div><div class="l">${label}</div></div>`
}

function bars(rows, { pretty } = {}) {
  if (!rows || !rows.length) return '<p class="empty">No data yet.</p>'
  const max = Math.max(...rows.map((r) => r.count), 1)
  return rows
    .slice(0, 8)
    .map((r) => {
      const name = esc(pretty ? pretty(r.name) : r.name)
      const w = Math.max(3, Math.round((r.count / max) * 100))
      return `<div class="bar"><span class="name" title="${name}">${name}</span><span class="track"><span class="fill" style="width:${w}%"></span></span><span class="c">${fmt(
        r.count
      )}</span></div>`
    })
    .join('')
}

// Prettify a project slug like "hasta-mudra" -> "Hasta Mudra".
const prettySlug = (s) =>
  String(s).replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

function sparkline(timeline) {
  if (!timeline || !timeline.length) return '<p class="empty">No data yet.</p>'
  const w = 720
  const h = 90
  const max = Math.max(...timeline.map((d) => d.count), 1)
  const step = timeline.length > 1 ? w / (timeline.length - 1) : 0
  const pts = timeline.map((d, i) => {
    const x = Math.round(i * step)
    const y = Math.round(h - (d.count / max) * (h - 10) - 2)
    return [x, y]
  })
  const line = pts.map((p) => p.join(',')).join(' ')
  const area = `0,${h} ${line} ${w},${h}`
  const last = pts[pts.length - 1]
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Pageviews per day">
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(201,168,76,0.35)"/>
        <stop offset="100%" stop-color="rgba(201,168,76,0)"/>
      </linearGradient></defs>
      <polygon points="${area}" fill="url(#g)"/>
      <polyline points="${line}" fill="none" stroke="#e8c97a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="#e8c97a"/>
    </svg>`
}

async function load() {
  let d
  try {
    const res = await fetch(`/api/stats?days=${days}`)
    d = await res.json()
  } catch (e) {
    $('kpis').innerHTML = '<p class="empty">Could not reach the analytics server.</p>'
    return
  }

  const t = d.totals || {}
  $('kpis').innerHTML =
    kpi(t.visitors, 'Unique visitors') +
    kpi(t.pageviews, 'Pageviews') +
    kpi(t.githubClicks, 'GitHub clicks') +
    kpi(t.resumeDownloads, 'Resume opens')

  $('feature').innerHTML = `<span class="label">Most-viewed project</span><span class="val">${
    d.mostViewed ? esc(prettySlug(d.mostViewed)) : '—'
  }</span>`

  $('spark').innerHTML = sparkline(d.timeline)
  $('projectClicks').innerHTML = bars(d.projectClicks, { pretty: prettySlug })
  $('projectViews').innerHTML = bars(d.projectViews, { pretty: prettySlug })
  $('sources').innerHTML = bars(d.sources)
  $('devices').innerHTML = bars(d.devices)
  $('browsers').innerHTML = bars(d.browsers)
  $('geography').innerHTML = bars(d.geography)

  $('foot').innerHTML = `Range: last ${esc(d.rangeDays)} days · ${fmt(
    d.totalEvents
  )} events recorded. Privacy by design — a random first-party id per browser, coarse device class, referrer host, and country only. Drop <code>track.js</code> on the portfolio to start collecting.`
}

$('ranges').addEventListener('click', (e) => {
  const btn = e.target.closest('.range')
  if (!btn) return
  days = Number(btn.dataset.days)
  document.querySelectorAll('.range').forEach((b) => b.setAttribute('aria-pressed', b === btn))
  load()
})

load()
