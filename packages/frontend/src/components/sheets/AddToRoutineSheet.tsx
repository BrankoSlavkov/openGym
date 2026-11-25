import { useStore } from '../../store/useStore.ts'
import { exerciseNameText, uid, exCount } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nav } from '../../lib/nav.ts'
import Icon from '../Icon.tsx'
import { glyphOf, DEFAULT_GLYPH } from '../../lib/glyphs.ts'
import { tappable } from '../../lib/use-sheet-keyboard.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { exConfigSheet } from './ExConfigSheet.tsx'
import { type Ex, S, toast, ui, update } from './shared/store.ts'

/* ============================ add to routine ============================ */
function AddToRoutine({ ex, close }: { ex: Ex; close: () => void }) {
  const st = useStore((s) => s.S)
  const pick = (rid: string) => {
    close()
    const isNew = rid === '_new'
    exConfigSheet(
      ex,
      null,
      (cfg) => {
        update((s) => {
          const made: Routine = { id: uid(), name: 'New routine', emoji: DEFAULT_GLYPH, ex: [] }
          const r = isNew ? made : s.routines.find((x) => x.id === rid)
          if (isNew) s.routines.push(made)
          if (r) r.ex.push({ ...cfg, id: ex.id })
        })
        const r = isNew ? S().routines[S().routines.length - 1] : st.routines.find((x) => x.id === rid)
        toast(`“${exerciseNameText(ex)}” added to ${r ? r.name : 'routine'}`)
        if (isNew && r) nav('/plan/r/' + r.id)
      },
      null,
      isNew ? null : st.routines.find((x) => x.id === rid),
    )
  }
  return (
    <>
      <h3 className={exerciseNameClass(ex)}>{`Add “${exerciseNameFor(ex)}”`}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Pick a routine. Sets, reps and weight come next.
      </div>
      <div className="list">
        {st.routines.map((r) => (
          <div key={r.id} className="item" {...tappable(() => pick(r.id))}>
            <span className="lrow-i">
              <Icon name={glyphOf(r.emoji)} />
            </span>
            <div className="grow">
              <div className="tt">{r.name}</div>
              <div className="ss">{exCount(r.ex.length)}</div>
            </div>
            {r.ex.some((e) => e.id === ex.id) && <span className="tag">already in</span>}
            <Icon name="plus" className="chev" />
          </div>
        ))}
        <div className="item" {...tappable(() => pick('_new'))}>
          <span className="lrow-i" style={{ background: 'var(--surface-3)' }}>
            <Icon name="plusCircle" />
          </span>
          <div className="grow">
            <div className="tt">New routine</div>
            <div className="ss">Create one and start with this exercise</div>
          </div>
          <Icon name="plus" className="chev" />
        </div>
      </div>
    </>
  )
}
export const addToRoutineSheet = (ex: Ex) => ui().openSheet((close) => <AddToRoutine ex={ex} close={close} />)
