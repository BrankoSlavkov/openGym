/** @jsxImportSource @solidjs/web */
// An exercise's picture, in Solid (migration-plan.md, C2; the React one, Media.tsx, stays for the
// workout screens, the rules both follow are media-core.ts). A built-in exercise draws its animation
// here (media/BuiltinMedia.solid.tsx). A custom exercise's own photo, GIF, video or link, your own
// media on a built-in, its switch and the YouTube cards are still React (CustomMedia.tsx,
// OwnExerciseMedia.tsx), drawn through islands until F-prep converts them.
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { isCustomEx } from '../lib/exercises.ts'
import { sx } from '../solid/sx.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { styles } from './Media.styles.ts'
import { CustomMedia, LinkCard, OwnMediaFlip } from './react-media-parts.ts'
import BuiltinMedia from './media/BuiltinMedia.solid.tsx'
import { hasAnimation, mediaLinks, ownMediaId, ownMediaOf, type MediaProps } from './media-core.ts'

export type { MediaProps } from './media-core.ts'

export default function Media(props: MediaProps) {
  const size = useStore.select((s) => s.S.gifSize)
  const exMedia = useStore.select((s) => s.S.exMedia)
  const own = createMemo(() => {
    const id = ownMediaId(props.ex)
    return ownMediaOf(id, id ? exMedia()?.[id] : undefined)
  })
  // Yours first (or the exercise has no animation): your media in the animation's place.
  const ownFirst = createMemo(() => {
    const o = own()
    return o && (o.show === 'own' || !hasAnimation(props.ex)) ? o : null
  })
  const links = createMemo(() => mediaLinks(props.ex, props.notes))
  const shared = () => ({ id: props.id, compact: props.compact, minimizable: props.minimizable, sayAs: props.sayAs })
  // Yours or the animation, whichever the exercise shows first, with a switch on the picture.
  const flip = () => (
    <Show when={own() && hasAnimation(props.ex) ? own() : null}>
      {(o) => <ReactIsland component={OwnMediaFlip} props={{ exId: props.ex.id, showing: o().show }} />}
    </Show>
  )
  return (
    <>
      <Switch fallback={<BuiltinMedia {...props} />}>
        <Match when={isCustomEx(props.ex)}>
          <ReactIsland component={CustomMedia} props={{ ...shared(), ex: props.ex }} />
        </Match>
        <Match when={ownFirst()}>
          {(o) => (
            <div {...sx('own-wrap', styles.ownWrap)}>
              <ReactIsland
                component={CustomMedia}
                props={{ ...shared(), ex: { ...props.ex, custom: true, media: o().m, url: undefined } }}
              />
              {flip()}
            </div>
          )}
        </Match>
        <Match when={own()}>
          <div {...sx('own-wrap', styles.ownWrap)}>
            <BuiltinMedia {...props} />
            {flip()}
          </div>
        </Match>
      </Switch>
      <Show when={!props.minimizable || size() !== 'off'}>
        <For each={links()}>
          {(url) => (
            <ReactIsland
              component={LinkCard}
              props={{ url, compact: props.compact, mini: !!props.minimizable && size() === 'mini' }}
            />
          )}
        </For>
      </Show>
    </>
  )
}
