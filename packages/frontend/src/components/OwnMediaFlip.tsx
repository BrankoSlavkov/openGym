import { useStore } from '../store/useStore.ts'
import { setExMediaShow } from '../lib/ex-media.ts'
import type { AppState } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'

/** The little switch on the picture itself: flip between yours and the animation. */
export function OwnMediaFlip({ exId, showing }: { exId: string; showing: 'own' | 'stock' }) {
  const update = useStore((s) => s.update)
  const toStock = showing === 'own'
  return (
    <button
      type="button"
      className="own-flip"
      data-swipe-ignore
      aria-label={toStock ? 'Show the animation' : 'Show yours'}
      onClick={(e) => {
        e.stopPropagation()
        update((s: AppState) => {
          setExMediaShow(s, exId, toStock ? 'stock' : 'own')
        })
      }}
    >
      <Icon name={toStock ? 'play' : 'camera'} />
      {toStock ? 'Animation' : 'Yours'}
    </button>
  )
}
