import { requiredTestValue } from './test-required.ts'
// Every sideways strip shares one compiled rule (overflow-y:hidden, both pan axes): a strip
// that scrolls sideways must never become a vertical scroller too, or a vertical swipe on it drags
// it down with the finger instead of scrolling the page (1.4.5 beta 67;
// moments; the chip rows in 60df0cf0 before that). A new overflow-x:auto rule fails here until it
// joins the shared list, so the bug cannot come back one page at a time.
import appCss from 'virtual:opengym-selector-css'
import { describe, it, expect } from 'vite-plus/test'

const rules = (css: string) => {
  const out: Array<{ sel: string; body: string; }> = []
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m
  while ((m = re.exec(flat))) out.push({ sel: m[1].trim(), body: m[2] })
  return out
}
const all = rules(appCss)
const shared = all.find((r) => /overflow-y:\s*hidden/.test(r.body) && /touch-action:\s*pan-x pan-y/.test(r.body))
const sharedSel = shared ? shared.sel.split(',').map((s) => s.trim()) : []
// Scroll areas that are not strips of chips or cards (a wide table, a code block) may scroll both ways.
const NOT_A_STRIP = new Set<string>([])

describe('sideways strips', () => {
  it('have one shared rule', () => {
    expect(shared, 'the shared strip rule').toBeTruthy()
    expect(requiredTestValue(shared).body).toMatch(/overscroll-behavior-x:\s*contain/)
    expect(requiredTestValue(shared).body).not.toMatch(/touch-action:\s*pan-x\s*[;}]?$/m)
  })

  it('every overflow-x:auto strip is in it', () => {
    const strips = all
      .filter((r) => /overflow-x:\s*(auto|scroll)/.test(r.body) && !/overflow-y:\s*(auto|scroll)/.test(r.body))
      .flatMap((r) => r.sel.split(',').map((s) => s.trim()))
      .filter((s) => !s.startsWith('@') && !NOT_A_STRIP.has(s))
    // Fork: fewer as strips move to StyleX (checked below), so the floor only proves the scan works.
    expect(strips.length).toBeGreaterThan(4)
    const missing = strips.filter((s) => !sharedSel.includes(s))
    expect(missing).toEqual([])
  })

  it('no strip claims only the horizontal axis (a vertical swipe on it must scroll the page)', () => {
    const panX = all
      .filter((r) => /touch-action:\s*pan-x\s*(;|$)/.test(r.body.trim() + ';'))
      .flatMap((r) => r.sel.split(',').map((s) => s.trim()))
      .filter((s) => sharedSel.some((x) => s.includes(x)))
    expect(panX).toEqual([])
  })
})

// Fork: StyleX styles have no shared selector list, so each sideways strip carries the rule itself.
describe('sideways strips in StyleX', () => {
  it('every overflowX auto style also stops vertical scroll and leaves both pan axes', async () => {
    const { stylexSources, styleObjects } = await import('./stylex-sources.test-util.ts')
    const strips = stylexSources().flatMap(({ file, src }) =>
      styleObjects(src)
        .filter((o) => /overflowX: '(auto|scroll)'/.test(o.body) && !/overflowY: '(auto|scroll)'/.test(o.body))
        .map((o) => ({ ...o, file })),
    )
    expect(strips.length).toBeGreaterThan(1)
    for (const s of strips) {
      expect(s.body, `${s.file} ${s.name}`).toMatch(/overflowY: 'hidden'/)
      expect(s.body, `${s.file} ${s.name}`).toMatch(/overscrollBehaviorX: 'contain'/)
      expect(s.body, `${s.file} ${s.name}`).toMatch(/touchAction: 'pan-x pan-y'/)
    }
  }, 30_000) // scans every style file: slow when several suites share the machine
})
