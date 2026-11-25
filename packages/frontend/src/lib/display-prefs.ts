// Settings → Look & Home → Motion and Text size (v1.4.5): the app's own switches, on top of the
// phone's. Kept per device (localStorage), since a phone and a laptop want different sizes, and
// applied before the first render (main.jsx), so nothing jumps.
//
// Motion 'less' does what the system's "Reduce motion" does: every CSS animation and transition
// ends at once (the .reduce-motion rule in index.css), and every place in the app that asks
// matchMedia('(prefers-reduced-motion: reduce)') hears yes, which is how the swipes, the tour,
// the timers already decide. One switch, no second code path to forget.
// Text size scales the root font size: the type scale (--fs-* in index.css) is in rem.
// "Default" is the browser's own size (its font size setting already moves the root size, which
// is in %); the other sizes are fixed factors on top of it.

interface DisplayWindow {
  document?: Document
  matchMedia?: Window['matchMedia']
  addEventListener?: (type: string, listener: () => void) => void
}
type Motion = 'system' | 'less'
export type TextSize = keyof typeof TEXT_SIZES
interface DisplayPreferences {
  motion: Motion
  text: TextSize
}

const KEY = 'gym_display'
export const TEXT_SIZES = { smallest: 0.82, small: 0.9, default: 1, large: 1.12, larger: 1.25, largest: 1.4 }
/** The factor a choice comes to on this device. */
export function textScaleFor(text: unknown) {
  if (text === 'default' || !isTextSize(text)) return 1
  return TEXT_SIZES[text]
}
const isTextSize = (value: unknown): value is TextSize => typeof value === 'string' && Object.hasOwn(TEXT_SIZES, value)
const QUERY = /prefers-reduced-motion\s*:\s*reduce/

export function readDisplay(): DisplayPreferences {
  let v: { motion?: unknown; text?: unknown } | null = null
  try {
    v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    /* nothing saved, or no storage */
  }
  return {
    motion: v?.motion === 'less' ? 'less' : 'system',
    text: isTextSize(v?.text) ? v.text : 'default',
  }
}

let less = false
let patched = false
function patchMatchMedia(win: DisplayWindow) {
  if (patched || typeof win?.matchMedia !== 'function') return
  patched = true
  const orig = win.matchMedia
  win.matchMedia = function (q) {
    const real = orig.call(win, q)
    if (!less || !QUERY.test(String(q))) return real
    // The same object with `matches` saying yes: listeners still work on the real one.
    return new Proxy(real, {
      get: (target, key) => {
        if (key === 'matches') return true
        const value: unknown = Reflect.get(target, key)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
  }
}

/** Applies a display choice to the page (and remembers it when `save`). */
export function applyDisplay(
  d: DisplayPreferences = readDisplay(),
  { save = false, win = globalThis }: { save?: boolean; win?: DisplayWindow } = {},
) {
  less = d.motion === 'less'
  patchMatchMedia(win)
  const root = win?.document?.documentElement
  if (root) {
    root.classList.toggle('reduce-motion', less)
    const k = textScaleFor(d.text)
    if (k === 1) root.style.removeProperty('font-size')
    else root.style.fontSize = Math.round(k * 100) + '%'
    // For the few things that size themselves in px from JS (canvas charts): the same factor.
    root.style.setProperty('--text-k', String(k))
  }
  if (save) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ motion: d.motion, text: d.text }))
    } catch {
      /* private mode */
    }
  }
  return d
}

/** For the tests. */
export function _resetDisplay() {
  less = false
  patched = false
}
