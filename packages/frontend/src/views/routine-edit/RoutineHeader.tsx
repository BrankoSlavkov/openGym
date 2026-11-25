import { isFavRoutine, toggleFavRoutine } from '../../lib/routine-favs.ts'
import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { glyphPicker } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import type { Routine } from '../../lib/domain-types.ts'

// The editor's header: back to Plan, the routine's name, its star and its icon.
export default function RoutineHeader({
  r,
  id,
  editRoutine,
}: {
  r: Routine
  id: string
  editRoutine: (fn: (routine: Routine) => void) => void
}) {
  const nav = useNavigate()
  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  return (
    <div className="hdr">
      <button
        className="iconbtn"
        data-back="/plan"
        data-tour="routine-back"
        onClick={() => nav('/plan')}
        aria-label="Plan"
      >
        <Icon name="chevronLeft" />
      </button>
      <div style={{ flex: 1, margin: '0 12px' }}>
        <input
          className="input"
          data-tour="routine-name"
          aria-label="Routine name"
          defaultValue={r.name}
          style={{ fontWeight: 600, fontSize: 'var(--fs-title3)', letterSpacing: '-.021em' }}
          onChange={(e) =>
            editRoutine((routine) => {
              routine.name = e.target.value.trim() || 'Routine'
            })
          }
        />
      </div>
      {/* The star (#327, lib/routine-favs.ts): a favourite leads Plan's list and the Start sheet. */}
      <button
        className={'iconbtn fav-btn' + (isFavRoutine(r) ? ' on' : '')}
        aria-pressed={isFavRoutine(r)}
        data-routine-fav
        aria-label={isFavRoutine(r) ? 'Remove from favourites' : 'Add to favourites'}
        onClick={() => {
          let on = false
          update((s) => {
            on = toggleFavRoutine(s, id)
          })
          toast(on ? 'Starred. It leads your routines now.' : 'No longer a favourite.')
        }}
      >
        <Icon name={isFavRoutine(r) ? 'starFill' : 'star'} />
      </button>
      <button
        className="iconbtn"
        aria-label="Pick an icon"
        onClick={() =>
          glyphPicker(r.emoji, (g: string) =>
            editRoutine((routine) => {
              routine.emoji = g
            }),
          )
        }
      >
        <Icon name={glyphOf(r.emoji)} />
      </button>
    </div>
  )
}
