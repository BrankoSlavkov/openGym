/** @jsxImportSource @solidjs/web */
import { useStore } from '../store/useStore.ts'
import { setExMediaShow } from '../lib/ex-media.ts'
import Icon from './Icon.solid.tsx'

/** The little switch on the picture itself: flip between yours and the animation. */
export function OwnMediaFlip(props: { exId: string; showing: 'own' | 'stock' }) {
  const toStock = () => props.showing === 'own'
  return (
    <button
      type="button"
      class="own-flip"
      data-swipe-ignore
      aria-label={toStock() ? 'Show the animation' : 'Show yours'}
      onClick={(e) => {
        e.stopPropagation()
        useStore.getState().update((s) => {
          setExMediaShow(s, props.exId, toStock() ? 'stock' : 'own')
        })
      }}
    >
      <Icon name={toStock() ? 'play' : 'camera'} />
      {toStock() ? 'Animation' : 'Yours'}
    </button>
  )
}
