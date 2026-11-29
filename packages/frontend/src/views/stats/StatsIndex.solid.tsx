/** @jsxImportSource @solidjs/web */
// The sticky index over Stats (redesign 1.4.5, P5): Overview, Body, Lifts and, when there is any,
// Effort. A tap scrolls to that part and puts it in the address (#/stats?section=lifts, so the
// part can be linked and comes back on reload); scrolling moves the highlight along. The address
// is rewritten with replaceState, not a router navigation, so the app's own scroll restore for a
// route change never fights the scroll the tap just started. In Solid (migration-plan.md, D5b).
import { createSignal, onSettled, untrack } from 'solid-js'
import { scrollToTop } from '../../lib/scroll-top.ts'
import { Segmented } from '../../components/ui.solid.ts'

const sectionOfHash = () => /[?&]section=([a-z]+)/.exec(window.location.hash || '')?.[1] || ''

/** One part of Stats the index jumps to. */
export interface StatsSection {
  value: string
  label: string
}

export default function StatsIndex(props: { sections: StatsSection[] }) {
  // Where the address asked for, when the page has that part as it opens.
  const asked = untrack(() => props.sections.find((x) => x.value === sectionOfHash())?.value ?? 'overview')
  const [cur, setCur] = createSignal(asked)
  let quietUntil = 0 // the scroll a tap started is not the reader's: hold the spy
  const go = (v: string, smooth = true) => {
    setCur(v)
    quietUntil = Date.now() + 900
    const behavior = smooth ? 'smooth' : 'auto'
    // The same way up as the back-to-top button: a glide WebKit drops is finished as a jump.
    if (v === 'overview') {
      if (smooth) scrollToTop()
      else window.scrollTo?.({ top: 0, behavior })
    } else document.getElementById('stats-' + v)?.scrollIntoView?.({ block: 'start', behavior })
    try {
      const base = (window.location.hash || '#/stats').split('?')[0]
      window.history.replaceState(window.history.state, '', base + (v === 'overview' ? '' : '?section=' + v))
    } catch {
      /* a sandboxed frame: the scroll is what matters */
    }
  }
  onSettled(() => {
    if (asked === 'overview') return
    // Once now, and once more when the cards above have drawn their charts and grown: the first
    // jump alone landed a screen short. Not again if the reader has started scrolling by then.
    const frame = window.requestAnimationFrame(() => go(asked, false))
    let moved = false
    const mark = () => {
      moved = true
    }
    window.addEventListener('touchstart', mark, { passive: true, once: true })
    window.addEventListener('wheel', mark, { passive: true, once: true })
    const settle = window.setTimeout(() => {
      if (!moved) go(asked, false)
    }, 450)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.removeEventListener('touchstart', mark)
      window.removeEventListener('wheel', mark)
    }
  })
  onSettled(() => {
    let raf = 0
    const spy = () => {
      raf = 0
      if (Date.now() < quietUntil) return
      // A sheet pins the body (Modals.solid.tsx): scrollY is 0 and the page as tall as the screen,
      // which read as "at the very bottom" and moved the highlight to Effort behind every sheet
      // opened from Stats (Ranges, About you). The pinned page has not moved; leave the highlight.
      if (document.body.style.position === 'fixed') return
      const bar = document.querySelector('.stats-index')
      const line = (bar ? bar.getBoundingClientRect().bottom : 0) + 24
      let on = 'overview'
      for (const x of props.sections) {
        const el = document.getElementById('stats-' + x.value)
        if (el && el.getBoundingClientRect().top <= line) on = x.value
      }
      // the last part may be too short to reach the line: at the very bottom it is the one read
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2)
        on = props.sections[props.sections.length - 1]?.value ?? on
      setCur(on)
    }
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(spy)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  })
  return (
    <nav class="stats-index" aria-label="Stats">
      <Segmented class="stats-index-seg" value={cur()} onChange={(v) => go(v)} options={props.sections} />
    </nav>
  )
}
