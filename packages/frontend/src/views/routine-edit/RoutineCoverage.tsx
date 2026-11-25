import type { ProfileState } from '../../store/useStore.ts'
import BodyMap from '../../components/BodyMap.tsx'
import { loadOfRoutine, rankOf, MUSCLE_NAME } from '../../lib/muscles.ts'
import type { Routine } from '../../lib/domain-types.ts'

// Coverage of the routine as planned, so a gap shows up while you're building it
// rather than after a month of training around it.
export default function RoutineCoverage({ r, S }: { r: Routine; S: ProfileState }) {
  const load = loadOfRoutine(r)
  const { worked } = rankOf(load)
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <h2>What this session hits</h2>
      <BodyMap load={load} body={S.body} />
      <div className="mchips">
        {worked.slice(0, 6).map((m) => (
          <span key={m} className="mchip">
            {MUSCLE_NAME[m]}
          </span>
        ))}
      </div>
    </div>
  )
}
