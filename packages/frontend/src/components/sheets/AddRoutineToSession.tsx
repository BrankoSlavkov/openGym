import { useStore } from '../../store/useStore.ts'
import { exCount } from '../../lib/format.ts'
import Icon from '../Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import { buildSessionEntries } from '../../lib/session-start.ts'
import { joinSessionNoProg } from '../../lib/session-noprog.ts'
import { deriveSessionName } from '../../lib/session-merge.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { S, toast, ui, update } from './shared/store.ts'

/* ============================ add a routine mid-session ============================ */
// The workout header ⋮ → Add routine. Single-pick: a routine already in the session, or one
// with no exercises, is shown disabled and tagged. Picking one appends its entries (each
// stamped with its `rid`), extends `s.active.routineIds`, and re-derives the session name.
// `s.active.cur` is left where it is — the appended block is reached by scrolling / Next.
function AddRoutineToSession({ close }: { close: () => void }) {
  const st = useStore((s) => s.S)
  const active = st.active
  if (!active) return null
  const inSession = new Set([active.routineIds || []].flat())
  const add = (r: Routine) => {
    const entries = buildSessionEntries(sessionHistory(st), r).map((e) => ({ ...e, rid: r.id }))
    update((s) => {
      const a = s.active
      if (!a) return
      // A session kept out of progression as a whole (the header ⋮) keeps the routine's
      // exercises out too, the same as an exercise added on its own.
      a.entries.push(...entries.map((e) => joinSessionNoProg(a, e)))
      const ids = [...[a.routineIds || []].flat(), r.id]
      a.routineIds = ids
      if (!a.customName) {
        a.name =
          deriveSessionName(
            ids.map((id) => s.routines.find((x) => x.id === id)?.name).filter((n): n is string => !!n),
          ) ?? undefined
      }
    })
    close()
    toast(`${r.name} added (${exCount(r.ex.length)})`)
  }
  return (
    <>
      <h3>Add routine</h3>
      <div className="list">
        {st.routines.map((r) => {
          const already = inSession.has(r.id)
          const empty = !(r.ex || []).length
          const disabled = already || empty
          return (
            <div
              key={r.id}
              className={'item' + (disabled ? ' disabled' : '')}
              aria-disabled={disabled || undefined}
              {...tappable(disabled ? null : () => add(r))}
            >
              <span className="lrow-i">
                <Icon name={glyphOf(r.emoji)} />
              </span>
              <div className="grow">
                <div className="tt">{r.name}</div>
                <div className="ss">{exCount(r.ex.length)}</div>
              </div>
              {already ? (
                <span className="tag">already added</span>
              ) : empty ? (
                <span className="tag">no exercises</span>
              ) : (
                <Icon name="chevronRight" className="chev" />
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
export function addRoutineToSessionSheet() {
  if (!S().active) return
  ui().openSheet((close) => <AddRoutineToSession close={close} />)
}
