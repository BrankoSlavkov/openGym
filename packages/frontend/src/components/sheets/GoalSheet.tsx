import { useState } from 'react'
import { fmtNum } from '../../lib/format.ts'
import { lastBW } from '../../lib/history.ts'
import { Button } from '../ui.tsx'
import { bwTooHeavy, WeightInput } from './BwSheet.tsx'
import { S, toast, ui, update } from './shared/store.ts'

/* ============================ target weight ============================ */
export function bwDeltaColor(delta: number | null | undefined, currentW: number): string {
  if (!delta) return 'var(--label-2)'
  const target = S().targetW
  if (!target) return 'var(--label)'
  const up = target > currentW
  return delta > 0 === up ? 'var(--acc-ink)' : 'var(--red-ink)'
}
function GoalSheet({ close }: { close: () => void }) {
  const st = S()
  const bw = lastBW(st)
  const [v, setV] = useState(st.targetW || (bw ? bw.w : 70))
  return (
    <>
      <h3>Target weight</h3>
      <div className="muted small">
        Your goal is drawn as a line through the weight charts, and gains/losses are colored by whether they move toward
        it.
      </div>
      <WeightInput value={v} setValue={setV} unit={st.unit} />
      <div style={{ height: 14 }} />
      <Button
        variant="primary"
        onClick={() => {
          const n = Math.round((v || 0) * 10) / 10
          if (!n || n <= 0) {
            toast('Enter a valid weight')
            return
          }
          if (bwTooHeavy(n, st.unit)) return
          update((s) => {
            s.targetW = n
          })
          close()
          const b = lastBW(S())
          toast(`Goal set: ${fmtNum(n) + ' ' + st.unit}` + (b ? ' (' + `${fmtNum(Math.abs(n - b.w))} to go` + ')' : ''))
        }}
      >
        Save goal
      </Button>
      {st.targetW && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="danger"
            onClick={() => {
              update((s) => {
                s.targetW = null
              })
              close()
              toast('Goal removed')
            }}
          >
            Remove goal
          </Button>
        </>
      )}
    </>
  )
}
export const goalSheet = () => ui().openSheet((close) => <GoalSheet close={close} />)
