/*
 * Portfolio analytics — tracking snippet (~1 KB, no cookies, no dependencies).
 *
 * Add to the portfolio once, e.g. in app/layout.tsx:
 *   <script defer src="https://YOUR-ANALYTICS-HOST/track.js"></script>
 * (locally: http://localhost:4000/track.js)
 *
 * It sends: a pageview on load and on every client-side route change, and a
 * click event whenever a visitor opens a project, a GitHub link, or the resume.
 * The only identifier is a random id kept in this browser's localStorage —
 * first-party, not shared across sites, and never tied to an IP.
 */
;(function () {
  var script = document.currentScript
  // Endpoint = explicit data-endpoint, else the origin track.js was served from.
  var ENDPOINT =
    (script && script.dataset && script.dataset.endpoint) ||
    (script && script.src && new URL(script.src).origin) ||
    location.origin

  var vid
  try {
    vid = localStorage.getItem('pa_vid')
    if (!vid) {
      vid =
        (crypto && crypto.randomUUID && crypto.randomUUID()) ||
        Date.now().toString(36) + Math.random().toString(36).slice(2)
      localStorage.setItem('pa_vid', vid)
    }
  } catch (e) {
    vid = 'anon'
  }

  function send(type, extra) {
    var payload = {
      type: type,
      visitorId: vid,
      path: location.pathname,
      referrer: document.referrer || '',
      ua: navigator.userAgent,
    }
    if (extra) for (var k in extra) payload[k] = extra[k]
    var body = JSON.stringify(payload)
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(ENDPOINT + '/api/collect', body)
      else
        fetch(ENDPOINT + '/api/collect', {
          method: 'POST',
          body: body,
          keepalive: true,
          headers: { 'Content-Type': 'text/plain' },
        })
    } catch (e) {}
  }

  // First view.
  send('pageview')

  // Client-side navigation (Next.js App Router uses history.pushState).
  var lastPath = location.pathname
  function onRoute() {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname
      send('pageview')
    }
  }
  ;['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m]
    history[m] = function () {
      var r = orig.apply(this, arguments)
      setTimeout(onRoute, 0)
      return r
    }
  })
  window.addEventListener('popstate', onRoute)

  // Click intent — classify by the link's destination.
  document.addEventListener(
    'click',
    function (e) {
      var a = e.target && e.target.closest && e.target.closest('a')
      if (!a) return
      var href = a.getAttribute('href') || ''
      var manual = a.getAttribute('data-ev')
      if (manual) return send(manual, { label: a.getAttribute('data-ev-label') || href })
      if (/github\.com/i.test(href)) send('github_click', { label: href })
      else if (/drive\.google\.com|\.pdf($|\?)|\/resume/i.test(href))
        send('resume_download', { label: href })
      else {
        var m = href.match(/\/projects\/([^/?#]+)/)
        if (m) send('project_click', { project: m[1] })
      }
    },
    true
  )
})()
