/** @jsxImportSource @solidjs/web */
/* ============================ target weight ============================ */
// The goal line through the weight charts (migration-plan.md, B1; was GoalSheet.tsx). The weight
// input is still React (BwSheet, B2), drawn through an island.
import { createSignal, Show } from 'solid-js'
import { fmtNum } from '../../lib/format.ts'
import { lastBW } from '../../lib/history.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Button from '../Button.solid.tsx'
import { bwTooHeavy, WeightInput } from './shared/react-sheet-parts.ts'
import { S, toast, update } from './shared/store.ts'

function GoalSheet(props: { close: () => void }) {
  // The profile as the sheet opened (S() is a plain read, not a tracked one).
  const st = S()
  const bw = lastBW(st)
  const [v, setV] = createSignal(st.targetW || (bw ? bw.w : 70))
  const save = () => {
    const n = Math.round((v() || 0) * 10) / 10
    if (!n || n <= 0) {
      toast('Enter a valid weight')
      return
    }
    if (bwTooHeavy(n, st.unit)) return
    update((s) => {
      s.targetW = n
    })
    props.close()
    const b = lastBW(S())
    toast(`Goal set: ${fmtNum(n) + ' ' + st.unit}` + (b ? ' (' + `${fmtNum(Math.abs(n - b.w))} to go` + ')' : ''))
  }
  const remove = () => {
    update((s) => {
      s.targetW = null
    })
    props.close()
    toast('Goal removed')
  }
  return (
    <>
      <h3>Target weight</h3>
      <div class="muted small">
        Your goal is drawn as a line through the weight charts, and gains/losses are colored by whether they move toward
        it.
      </div>
      <ReactIsland component={WeightInput} props={{ value: v(), setValue: (n: number) => setV(n), unit: st.unit }} />
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={save}>
        Save goal
      </Button>
      <Show when={st.targetW}>
        <div style={{ height: '8px' }} />
        <Button variant="danger" onClick={remove}>
          Remove goal
        </Button>
      </Show>
    </>
  )
}

export const goalSheet = () => openSolidSheet((close) => <GoalSheet close={close} />)
