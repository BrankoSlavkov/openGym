import { StrictMode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './lib/query-client.ts'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'

import { useStore } from './store/useStore.ts'
import { startMediaSync } from './lib/media-sync.ts'
import { startLiveSync } from './store/live-sync.ts'

import { registerDailyFormSource } from './lib/daily-form.ts'
// Fork: the Coach's and the admin dashboard's styles are StyleX now (coach.styles.ts,
// views/Admin.styles.ts), compiled into the main stylesheet with the rest.
import './index.css'
import { hideBoot } from './lib/boot.ts'
import { guardFocusZoom } from './lib/viewport-zoom.ts'

import { applyDisplay } from './lib/display-prefs.ts'
import { clearRemovedKeys } from './lib/removed-keys.ts'

// App.tsx restores per-route scroll itself; the browser's own attempt races it.
// A script that dies before the app draws would otherwise leave the boot logo lifting forever.
window.addEventListener('error', hideBoot, { once: true })

if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

// The web build lets people pinch to zoom; on iOS a focused small field must not zoom the page.
guardFocusZoom()

// Settings → Look & Home → Motion and Text size, before anything draws.
applyDisplay()

// Storage left behind by features this fork removed (an openNutrition token among them).
clearRemovedKeys()

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
render()

// The photos and videos of custom exercises, in every build (the phone and the demo included):
// uploads of what the server lacks, the local clean-up, and the plan's files kept offline.
startMediaSync(useStore)
// The running workout on every device of the profile (fork feature, store/live-sync.ts).
startLiveSync(useStore)

// The daily-form check-in feeds the automatic deload suggestion (lib/deload-cycle.ts).
registerDailyFormSource()

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {})
  // The plan's exercise media, kept by the worker for a workout opened without a network (#281).
  // It only fetches ahead while the page runs as the installed app; a tab keeps what it has shown.
  import('./lib/media-prefetch.ts').then((m) => m.startMediaPrefetch(useStore)).catch(() => {})
  // A deploy reaches an app left open too, not just the next fresh start (lib/app-refresh.ts).
  import('./lib/app-refresh.ts').then((m) => m.startAppRefresh()).catch(() => {})
}
