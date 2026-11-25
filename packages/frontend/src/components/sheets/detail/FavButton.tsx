import { useStore } from '../../../store/useStore.ts'
import Icon from '../../Icon.tsx'
import { isFav, toggleFav } from '../../../lib/favourites.ts'
import { toast, updateGet } from '../shared/store.ts'

// The star beside an exercise's name: the detail sheet and the sheet a picked exercise opens in
// (adding one mid-workout, #1006), so a favourite can be made right where you meet the exercise.
export function FavButton({ id }: { id: string }) {
  const fav = useStore((s) => isFav(s.S, id))
  const flipFav = () => {
    const on = updateGet((s) => toggleFav(s, id))
    toast(on ? 'Added to favourites' : 'Removed from favourites')
  }
  return (
    <button
      type="button"
      className={'iconbtn fav-btn' + (fav ? ' on' : '')}
      aria-pressed={fav}
      aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
      onClick={flipFav}
    >
      <Icon name={fav ? 'starFill' : 'star'} />
    </button>
  )
}
