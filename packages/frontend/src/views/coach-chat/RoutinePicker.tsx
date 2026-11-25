import * as stylex from '@stylexjs/stylex'
import { glyphOf } from '../../lib/glyphs.ts'
import { Row } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import type { Routine } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

// "Improve which routine?": the sheet behind the chip and the menu row.
export default function RoutinePicker({
  S,
  close,
  askImprove,
}: {
  S: ProfileState
  close: () => void
  askImprove: (r: Routine) => Promise<void>
}) {
  return (
    <div {...stylex.props(cc.menu)}>
      <h3>Improve which routine?</h3>
      <div className="sect-b">
        {(S.routines || []).map((r) => (
          <Row
            key={r.id}
            icon={glyphOf(r.emoji)}
            iconTint="var(--acc)"
            title={r.name}
            subtitle={
              (r.ex || []).length === 1 ? `${(r.ex || []).length} exercise` : `${(r.ex || []).length} exercises`
            }
            accessory="chevron"
            onClick={() => {
              close()
              void askImprove(r)
            }}
          />
        ))}
        {!(S.routines || []).length && (
          <div {...sx(null, cc.empty)}>You don’t have any routines yet. Ask the Coach for a plan first.</div>
        )}
      </div>
      <div style={{ height: 10 }} />
    </div>
  )
}
