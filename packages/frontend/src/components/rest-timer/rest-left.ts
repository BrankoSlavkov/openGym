// What the rest bar's clock does (RestTimer.solid.tsx): a tap opens the wheel at the time that is
// left, for a rest that wants to be a round 2:00 rather than eight taps of +15. 0:00 ends the rest,
// like Skip. What is left is read again at Done, since the rest kept counting while the wheel was
// open. Done on a wheel nobody turned changes nothing: the rest keeps the seconds it counted down
// meanwhile, and one that ran out (or a switch-sides pause that ended) is not started again.
import { useUI } from '../../store/useUI.ts'
import { REST_MAX } from '../../lib/duration.ts'
import { durationSheet } from '../DurationWheel.solid.tsx'

export const clock = (sec: number) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')

export function adjustRestSheet() {
  const tm = useUI.getState().timer
  if (!tm) return
  const opened = tm.ready ? 0 : Math.min(tm.left, REST_MAX)
  durationSheet({
    title: 'Time left',
    value: opened,
    max: REST_MAX,
    off: 'Skip',
    footer: 'Scroll to 0:00 to end the rest now.',
    onDone: (v) => applyRestLeft(v, opened),
  })
}

// What the wheel's Done does to the rest as it is by then: a new time left, the rest ended at
// 0:00, or a fresh rest when the old one has run out (Ready) or was skipped meanwhile.
export function applyRestLeft(v: number, opened?: number) {
  if (opened !== undefined && v === opened) return
  const ui = useUI.getState()
  const now = ui.timer
  if (!now) {
    if (v > 0) ui.startRest(v)
    return
  }
  if (v <= 0) {
    ui.skipRest()
    return
  }
  if (now.ready) {
    ui.startRest(v, now.forIdx, { forSet: now.forSet, rest: now.rk })
    return
  }
  if (v !== now.left) ui.addRest(v - now.left)
}

/** The bar's fill, 0 to 1: what is left of the clock it shows. */
export const fillOf = (c: { left: number | null; total: number }) =>
  Math.max(0, Math.min(100, ((c.left ?? c.total) / c.total) * 100)) / 100

// Skip's label, when the longer of Skip and Dismiss would not fit beside the other buttons
// (a long label on a narrow phone): an icon then, named in full for a screen reader. Measured from
// hidden copies of both labels, so the choice is the same for counting and Ready and the row never
// reflows between them.
export function skipFitsIn(acts: HTMLElement): boolean | null {
  const skip = acts.querySelector('.skip')
  const probes = [...acts.querySelectorAll('.skip-probe > span')]
  if (!skip || !probes.length) return null
  const need = Math.max(...probes.map((p) => p.getBoundingClientRect().width))
  const cs = getComputedStyle(skip)
  const pad =
    parseFloat(cs.paddingLeft) +
    parseFloat(cs.paddingRight) +
    parseFloat(cs.borderLeftWidth) +
    parseFloat(cs.borderRightWidth)
  const others = [...acts.children]
    .filter((c) => c !== skip)
    .reduce((sum, c) => sum + c.getBoundingClientRect().width, 0)
  const gap = parseFloat(getComputedStyle(acts).columnGap) || 0
  const room = acts.clientWidth - others - gap * (acts.children.length - 1)
  return !(need > 0) || need + (pad || 0) <= room + 0.5
}
