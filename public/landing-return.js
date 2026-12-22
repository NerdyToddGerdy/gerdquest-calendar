// The landing page, before it draws. A file, not inline: the site's Content-Security-Policy allows no inline scripts.
// Returning players go straight to their desk. Add ?stay to see this page anyway.
try {
  if (!/[?&]stay\b/.test(location.search)) {
    var slots = JSON.parse(localStorage.getItem('questender.slots') || '[]')
    if (Array.isArray(slots) && slots.length) location.replace('play/')
  }
} catch { /* storage blocked: show the page */ }
