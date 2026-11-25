import { exLine } from '../../lib/history.ts'
import { exName } from '../../lib/coach.ts'
import Icon from '../../components/Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { typed, slotCfgOf, strOf } from './proposal-data.ts'
import type { BundleRoutine } from '../../lib/coach.ts'

const RoutineBlock = ({ r, unit, speedUnit }: { r: BundleRoutine; unit: string; speedUnit: string }) => (
  <div {...sx(null, pcard.rt)}>
    <div {...sx('pcard-rt-h', pcard.rtHead)}>
      <b {...sx(null, pcard.rtName)}>
        <Icon name={glyphOf(r.emoji)} />
        {r.name}
      </b>
      <span {...sx(null, pcard.rtCount)}>
        {r.ex.length === 1 ? `${r.ex.length} exercise` : `${r.ex.length} exercises`}
      </span>
    </div>
    {!!r.why && <div {...sx(null, pcard.why)}>{r.why}</div>}
    {r.ex.map((e, i) => (
      <div key={i} {...sx(null, pcard.ex)}>
        <div {...sx(null, pcard.exRow)}>
          <span {...sx(null, pcard.exName, !!typed(e.id) && pcard.ownName)}>{exName(e.id)}</span>
          <span {...sx(null, pcard.exLoad)}>{exLine(slotCfgOf(e), unit, speedUnit)}</span>
        </div>
        {!!e.why && <div {...sx(null, pcard.exWhy)}>{strOf(e.why)}</div>}
        {/* What the routine keeps (#1003): the cue shown under the exercise in every workout, and
        the backups a swap offers first. */}
        {!!e.note && (
          <div {...sx(null, pcard.exExtra)}>
            <Icon name="info" {...sx(null, pcard.exExtraIcon)} />
            {strOf(e.note)}
          </div>
        )}
        {Array.isArray(e.subs) && e.subs.length > 0 && (
          <div {...sx(null, pcard.exExtra)}>
            <Icon name="swap" {...sx(null, pcard.exExtraIcon)} />
            {`Backups: ${e.subs.map((id) => exName(typeof id === 'string' ? id : null)).join(', ')}`}
          </div>
        )}
      </div>
    ))}
  </div>
)

export default RoutineBlock
