import type { AppState } from '../lib/domain-types.ts'
// Weekly sets per muscle against a target range (lib/muscle-targets.js): the optional Home line. On
// Stats the ranges are drawn in the Muscles card (Stats.tsx MusclesCard), the bars beside the map.
// The sheet that sets each muscle's range is Solid (stats-sheets/MuscleTargetsSheet.solid.tsx, D5a).
import Icon from './Icon.tsx'
import { weeklySetsLine } from './weekly-sets-core.ts'

export { muscleTargetsSheet } from './sheets/solid-sheets-lazy.ts'

/** Home (Settings → Look & Home → Weekly sets on Home): the muscle with the most room this week. */
export function WeeklySetsHomeLine({ S, onOpen }: { S: AppState; onOpen: () => void }) {
  const line = weeklySetsLine(S)
  if (!line) return null
  return (
    <button type="button" className="wsets-home small" onClick={onOpen}>
      <Icon name="figureStrength" />
      <span>{line}</span>
      <Icon name="chevronRight" className="chev" />
    </button>
  )
}
