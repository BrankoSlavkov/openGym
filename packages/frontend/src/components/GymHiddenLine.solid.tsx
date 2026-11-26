/** @jsxImportSource @solidjs/web */
// A search filtered by an equipment profile says how many matches the profile hid, so an exercise you
// know exists doesn't just look missing, and one tap shows all equipment. In Solid (migration-plan.md,
// C2; the React one, GymHiddenLine.tsx, stays for the exercise picker). `count` is how many the search
// found that the profile leaves out; nothing shows at 0.
import { Show } from 'solid-js'
import { fmtNum } from '../lib/format.ts'

export default function GymHiddenLine(props: {
  count: number
  profile?: { name: string } | null
  onShowAll: () => void
}) {
  return (
    <Show when={props.count > 0 && props.profile}>
      {(p) => (
        <div class="small dim row" style={{ margin: '10px 4px', gap: '6px', 'align-items': 'center' }}>
          <span>{`Not in "${p().name}": ${fmtNum(props.count)} more`}</span>
          <button
            class="chip nocap"
            style={{ 'margin-inline-start': 'auto', padding: '3px 10px', 'font-size': 'var(--fs-caption)' }}
            onClick={() => props.onShowAll()}
          >
            Show all equipment
          </button>
        </div>
      )}
    </Show>
  )
}
