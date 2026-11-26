/** @jsxImportSource @solidjs/web */
import { untrack } from 'solid-js'
import { isFavRoutine, toggleFavRoutine } from '../../lib/routine-favs.ts'
import { nav } from '../../lib/nav.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import Icon from '../../components/Icon.solid.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import type { Routine } from '../../lib/domain-types.ts'

const glyphPicker = (current: string | null | undefined, onPick: (glyph: string) => void) =>
  import('../../components/sheets/GlyphPicker.solid.tsx').then((m) => m.glyphPicker(current, onPick))

// The editor's header: back to Plan, the routine's name, its star and its icon.
export default function RoutineHeader(props: {
  r: Routine
  id: string
  editRoutine: (fn: (routine: Routine) => void) => void
}) {
  const fav = () => isFavRoutine(props.r)
  return (
    <div class="hdr">
      <button class="iconbtn" data-back="/plan" data-tour="routine-back" onClick={() => nav('/plan')} aria-label="Plan">
        <Icon name="chevronLeft" />
      </button>
      <div style={{ flex: 1, margin: '0 12px' }}>
        {/* The name as the editor opened on it, as React's defaultValue: a blank field saves
          "Routine" without writing that back over what is being typed. */}
        <input
          class="input"
          data-tour="routine-name"
          aria-label="Routine name"
          value={untrack(() => props.r.name)}
          style={{ 'font-weight': 600, 'font-size': 'var(--fs-title3)', 'letter-spacing': '-.021em' }}
          onInput={(e) => {
            const value = e.currentTarget.value
            props.editRoutine((routine) => {
              routine.name = value.trim() || 'Routine'
            })
          }}
        />
      </div>
      {/* The star (#327, lib/routine-favs.ts): a favourite leads Plan's list and the Start sheet. */}
      <button
        class={'iconbtn fav-btn' + (fav() ? ' on' : '')}
        aria-pressed={fav() ? 'true' : 'false'}
        data-routine-fav
        aria-label={fav() ? 'Remove from favourites' : 'Add to favourites'}
        onClick={() => {
          let on = false
          useStore.getState().update((s) => {
            on = toggleFavRoutine(s, props.id)
          })
          useUI.getState().toast(on ? 'Starred. It leads your routines now.' : 'No longer a favourite.')
        }}
      >
        <Icon name={fav() ? 'starFill' : 'star'} />
      </button>
      <button
        class="iconbtn"
        aria-label="Pick an icon"
        onClick={() =>
          void glyphPicker(props.r.emoji, (g: string) =>
            props.editRoutine((routine) => {
              routine.emoji = g
            }),
          )
        }
      >
        <Icon name={glyphOf(props.r.emoji)} />
      </button>
    </div>
  )
}
