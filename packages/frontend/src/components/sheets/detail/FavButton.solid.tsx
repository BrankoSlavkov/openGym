/** @jsxImportSource @solidjs/web */
// The star beside an exercise's name on the detail sheet (Solid; the React FavButton.tsx stays for
// the exercise config sheet until B7), so a favourite can be made right where you meet the exercise.
// migration-plan.md, B4.
import { useStore } from '../../../store/useStore.ts'
import { isFav, toggleFav } from '../../../lib/favourites.ts'
import Icon from '../../Icon.solid.tsx'
import { toast, updateGet } from '../shared/store.ts'

export default function FavButton(props: { id: string }) {
  const fav = useStore.select((s) => isFav(s.S, props.id))
  const flipFav = () => {
    const on = updateGet((s) => toggleFav(s, props.id))
    toast(on ? 'Added to favourites' : 'Removed from favourites')
  }
  return (
    <button
      type="button"
      class={'iconbtn fav-btn' + (fav() ? ' on' : '')}
      aria-pressed={fav() ? 'true' : 'false'}
      aria-label={fav() ? 'Remove from favourites' : 'Add to favourites'}
      onClick={flipFav}
    >
      <Icon name={fav() ? 'starFill' : 'star'} />
    </button>
  )
}
