// The page-level settings the shell applies (migration-plan.md, S4): theme and accent, icons, the
// streak tints, sound and vibration switches, the weight step, and the files of one's own sounds.
// Each is a split effect on the slice it reads, so a change elsewhere in the profile runs none of
// them. Called once, by the shell.
import { createEffect, createMemo, untrack } from 'solid-js'
import { useStore, type StoreState } from '../store/useStore.ts'
import { setWeightDecimals } from '../lib/format.ts'
import { accentValue, applyAccent } from '../lib/accent.ts'
import { setPlayOnSilent, setVibrate } from '../lib/sound.ts'
import { setKnownBands } from '../lib/bands.ts'
import { applyProfileSteps, profileStep } from '../lib/weight-step.ts'
import { stepPlaces } from '../lib/progression.ts'
import { tintCss } from '../lib/streak-icons.ts'

type Theme = StoreState['S']['theme']

// theme === 'system' follows the OS/browser preference instead of a fixed choice.
const resolveTheme = (theme: Theme) =>
  theme === 'light' || theme === 'dark'
    ? theme
    : window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'

function applyPrefs(theme: Theme, accent: ReturnType<typeof accentValue>) {
  const de = document.documentElement
  const resolved = resolveTheme(theme)
  de.dataset.theme = resolved
  applyAccent(de, accent, resolved)
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = resolved === 'light' ? '#f2f2f7' : '#000000'
}

export function createAppPrefs() {
  const S = useStore.select((s) => s.S)
  const ready = useStore.select((s) => s.ready)

  // iOS: whether timer sounds get past the ring/silent switch (Settings → Sounds), page-level.
  createEffect(
    createMemo(() => !!S().soundOnSilent),
    (on) => setPlayOnSilent(on),
  )
  // Settings → Vibrate, the same way.
  createEffect(
    createMemo(() => S().vibrate !== false),
    (on) => setVibrate(on),
  )
  // The band names the set lines read (lib/bands.ts) and the profile's weight step
  // (lib/weight-step.ts): module-level values the screens read while they draw. A memo, so they are
  // in step before any screen reads them.
  // A step that needs two places (0.25) shows weights with two as well, or 52.25 would read 52.3.
  const places = createMemo(() => {
    const s = S()
    setKnownBands(s.bands)
    applyProfileSteps(s)
    const own = profileStep(s)
    return own && stepPlaces(own) >= 2 ? 2 : s.wdec
  })
  createEffect(
    () => places(),
    (n) => setWeightDecimals(n),
  )

  const accentKey = createMemo(() => JSON.stringify(accentValue(S())))
  const theme = createMemo(() => S().theme)
  createEffect(
    () => theme() + '\n' + accentKey(),
    () => {
      const t = untrack(theme)
      applyPrefs(t, accentValue(useStore.getState().S))
      // 'system' follows the OS live while the app is open; a fixed choice does not consult it.
      if (t !== 'system' || !window.matchMedia) return
      const mql = window.matchMedia('(prefers-color-scheme: dark)')
      const onChange = () => applyPrefs(t, accentValue(useStore.getState().S))
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
  )

  // Settings → Icons: openGym's own or the emoji (components/Glyph.tsx).
  createEffect(
    createMemo(() => (S().icons === 'emoji' ? 'emoji' : 'opengym')),
    (icons) => {
      document.documentElement.dataset.icons = icons
    },
  )

  // Settings → Icons → your own streak flame and freeze: the tints around them come from their
  // colour (lib/streak-icons.ts tintCss), one <style> per page, emptied on Reset to default.
  createEffect(
    createMemo(() => tintCss({ flameIcon: S().flameIcon, freezeIcon: S().freezeIcon })),
    (css) => {
      let el = document.getElementById('streak-icon-tints')
      if (!css) {
        el?.remove()
        return
      }
      if (!el) {
        el = document.createElement('style')
        el.id = 'streak-icon-tints'
        document.head.appendChild(el)
      }
      el.textContent = css
    },
  )

  // Sounds of one's own (lib/user-sounds.ts) are wanted at the end of a rest, maybe offline with
  // the screen off: their files come down to this device as soon as they are known.
  createEffect(
    createMemo(() => (ready() && Array.isArray(S().sounds) && S().sounds!.length ? S().sounds : null)),
    (sounds) => {
      if (!sounds) return
      import('../lib/user-sounds-files.ts').then((m) => m.ensureSoundFiles(useStore.getState().S)).catch(() => {})
    },
  )
}
