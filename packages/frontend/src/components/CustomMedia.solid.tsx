/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { exerciseNameText } from '../lib/format.ts'
import { cleanUrl, mediaOf } from '../lib/media-refs.ts'
import { mediaClass, type CustomMediaProps } from './custom-media-core.ts'
import { LinkCard } from './LinkCard.solid.tsx'
import { MediaView } from './MediaView.solid.tsx'
import Icon from './Icon.solid.tsx'

export default function CustomMedia(props: CustomMediaProps) {
  const gifSize = useStore.select((s) => s.S.gifSize)
  const listLayout = useStore.select((s) => (s.S.active?.workoutView || s.S.workoutView) === 'list')
  const media = createMemo(() => mediaOf(props.ex))
  const link = createMemo(() => cleanUrl(props.ex?.url))
  const mini = () => !!props.minimizable && gifSize() === 'mini'
  const toggle = () => (
    <Show when={props.minimizable}>
      <button
        class="giftoggle"
        aria-label={nameIn(props.sayAs || exerciseNameText(props.ex), mini() ? 'Expand' : 'Minimize')}
        onClick={(event) => {
          event.stopPropagation()
          const size = mini() ? 'full' : 'mini'
          useStore.getState().update((s) => {
            s.gifSize = size
          })
        }}
      >
        <Icon name={mini() ? 'expand' : 'minimize'} />
        {mini() ? 'Expand' : 'Minimize'}
      </button>
    </Show>
  )
  return (
    <Show when={!props.minimizable || gifSize() !== 'off'}>
      <Show when={media()} fallback={<LinkCard url={link()} compact={props.compact} mini={mini()} />}>
        {(m) => (
          <>
            <MediaView
              m={m()}
              id={props.id}
              cls={mediaClass(props.compact, mini())}
              name={exerciseNameFor(props.ex)}
              still={!!props.minimizable && listLayout()}
              mini={mini()}
              toggle={toggle()}
            />
            <Show when={link() && !mini()}>
              <LinkCard url={link()} compact />
            </Show>
          </>
        )}
      </Show>
    </Show>
  )
}
