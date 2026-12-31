// External theme restoration and toggle (strict CSP: zero inline scripts required in HTML).
;(function () {
  try {
    var stored = localStorage.getItem('theme')
    if (stored === 'dark' || stored === 'light') {
      document.documentElement.dataset.theme = stored
    }
  } catch (_error) {
    // Ignore storage errors in restricted browsing contexts.
  }

  function initThemeToggle() {
    var btn = document.querySelector('[data-theme-toggle]')
    if (!btn) return
    function current() {
      var explicit = document.documentElement.dataset.theme
      if (explicit === 'dark' || explicit === 'light') return explicit
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
    }
    function sync() {
      var mode = current()
      btn.setAttribute('aria-pressed', String(mode === 'dark'))
      btn.textContent = mode === 'dark' ? 'Light' : 'Dark'
    }
    btn.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark'
      document.documentElement.dataset.theme = next
      try {
        localStorage.setItem('theme', next)
      } catch (_error) {
        // Ignore storage errors in restricted browsing contexts.
      }
      sync()
    })
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)')
      if (mq.addEventListener) mq.addEventListener('change', sync)
    }
    sync()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeToggle, { once: true })
  } else {
    initThemeToggle()
  }
})()
