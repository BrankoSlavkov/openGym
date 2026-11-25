// What Settings asks of this device: the root's search and the About page's install tip.
// Running as an installed home-screen web app: no install tip then.
export const standalone = () => {
  try {
    // iOS Safari's own flag for a home-screen app, beside the standard media query.
    const nav: Navigator & { standalone?: boolean } = window.navigator
    return !!(window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true)
  } catch {
    return false
  }
}

// Apple devices, the iPad included (it says Macintosh): the install tip's Safari wording. Read here
// rather than from lib/api.js, whose test mocks across the Settings suites only carry IS_ANDROID.
export const APPLE_UA = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)
