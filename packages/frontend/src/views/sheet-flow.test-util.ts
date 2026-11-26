// Driving the exercise picker, the exercise config sheet and the confirm through the DOM, for flows
// that cross them (migration-plan.md B6: replaces sheetProps, which read React element props).
// Pass a host drawn with mountAnySheet (components/sheets/top-sheet.test-util.ts).
import type { Exercise } from '../lib/domain-types.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { interact } from '../test-mount.ts'
import { buttonIn, typeInto } from '../components/sheets/top-sheet.test-util.ts'

/** Searches the whole picker for `ex` and taps its row (the config sheet), or its own + with `quick`. */
export function pickInPicker(host: ParentNode, ex: Exercise, { quick = false } = {}) {
  // A swap opens on the same muscle: widen it to every exercise first.
  const all = [...host.querySelectorAll<HTMLElement>('.chips .chip')].find((c) => c.textContent.trim() === 'All')
  if (all && !all.classList.contains('on')) interact(() => all.click())
  interact(() => typeInto(host.querySelector('.picker-search input'), ex.n))
  const name = exerciseNameFor(ex).toLowerCase()
  const row = [...host.querySelectorAll<HTMLElement>('.list .item.tap-host')].find(
    (r) => r.querySelector('.tt')?.textContent.trim().toLowerCase() === name,
  )
  if (!row) throw new Error(`no picker row for ${ex.n}`)
  const target = row.querySelector<HTMLElement>(quick ? '.iconbtn.chev' : '.tap-main')
  if (!target) throw new Error('no button on the row')
  interact(() => target.click())
}

/** Types numbers into the config sheet's steppers (by their names) and a note, then taps `save`. */
export function fillConfig(
  host: ParentNode,
  fields: { sets?: number; reps?: number; weight?: number; note?: string },
  save: string,
) {
  const field = (label: string) => {
    const el = [...host.querySelectorAll<HTMLInputElement>('input')].find((i) =>
      (i.getAttribute('aria-label') || '').startsWith(label),
    )
    if (!el) throw new Error(`no field ${label}`)
    return el
  }
  if (fields.sets != null) interact(() => typeInto(field('Sets'), String(fields.sets)))
  if (fields.reps != null) interact(() => typeInto(field('Reps'), String(fields.reps)))
  if (fields.weight != null) interact(() => typeInto(field('Weight'), String(fields.weight)))
  if (fields.note != null) {
    const note = [...host.querySelectorAll('textarea')].find((t) => t.placeholder.startsWith('Note'))
    interact(() => typeInto(note, String(fields.note)))
  }
  tap(host, save)
}

/** Taps the button whose text is `text`. */
export function tap(host: ParentNode, text: string) {
  const b = buttonIn(host, text)
  if (!b) throw new Error(`no button ${text}`)
  interact(() => b.click())
}
