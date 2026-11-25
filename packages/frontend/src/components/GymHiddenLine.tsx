import { fmtNum } from '../lib/format.ts'

// A search filtered by an equipment profile says how many matches the profile hid, so an
// exercise you know exists doesn't just look missing, and one tap shows all equipment.
// `count` is how many the search found that the profile leaves out; nothing shows at 0.
interface GymHiddenLineProps {
  count: number
  profile?: { name: string } | null
  onShowAll: () => void
}

export default function GymHiddenLine({ count, profile, onShowAll }: GymHiddenLineProps) {
  if (!(count > 0) || !profile) return null
  return (
    <div className="small dim row" style={{ margin: '10px 4px', gap: 6, alignItems: 'center' }}>
      <span>{`Not in "${profile.name}": ${fmtNum(count)} more`}</span>
      <button
        className="chip nocap"
        style={{ marginInlineStart: 'auto', padding: '3px 10px', fontSize: 'var(--fs-caption)' }}
        onClick={onShowAll}
      >
        Show all equipment
      </button>
    </div>
  )
}
