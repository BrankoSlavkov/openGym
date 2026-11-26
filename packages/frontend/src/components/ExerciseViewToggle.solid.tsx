/** @jsxImportSource @solidjs/web */
// The button beside the search field that switches the exercise lists (Library, picker, muscle
// explorer) between rows and picture cards, in Solid (migration-plan.md, C2; the React one,
// ExerciseViewToggle.tsx, stays for the exercise picker). Not in the header: on a phone the Library
// header already leaves its title little room next to "By muscle", while the search row is
// full-width everywhere a list is, and sits right above the list it changes.
import { useStore } from '../store/useStore.ts'
import Icon from './Icon.solid.tsx'

export default function ExerciseViewToggle() {
  const cards = useStore.select((s) => s.S.exerciseView === 'cards')
  return (
    <button
      class={['iconbtn ex-view-btn', { on: cards() }]}
      aria-label="Cards"
      aria-pressed={cards() ? 'true' : 'false'}
      onClick={() => {
        const next = cards() ? 'list' : 'cards'
        useStore.getState().update((s: { exerciseView?: 'list' | 'cards' }) => {
          s.exerciseView = next
        })
      }}
    >
      <Icon name="grid" />
    </button>
  )
}
