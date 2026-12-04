/** @jsxImportSource @solidjs/web */
import { createMemo, For } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import BodyMap from '../../components/BodyMap.solid.tsx'
import { loadOfRoutine, rankOf, MUSCLE_NAME } from '../../lib/muscles.ts'
import type { Routine } from '../../lib/domain-types.ts'

// Coverage of the routine as planned, so a gap shows up while you're building it
// rather than after a month of training around it.
export default function RoutineCoverage(props: { r: Routine }) {
  const body = useStore.select((s) => s.S.body)
  const load = createMemo(() => loadOfRoutine(props.r))
  const worked = createMemo(() => rankOf(load()).worked.slice(0, 6))
  return (
    <div class="card" style={{ 'margin-top': '12px' }}>
      <h2>What this session hits</h2>
      <BodyMap load={load()} body={body()} />
      <div class="mchips">
        <For each={worked()} keyed={false}>
          {(m) => <span class="mchip">{MUSCLE_NAME[m()]}</span>}
        </For>
      </div>
    </div>
  )
}
