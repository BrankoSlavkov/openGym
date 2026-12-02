/** @jsxImportSource @solidjs/web */
// An exercise's picture, in Solid (migration-plan.md, C2; the React one, Media.tsx, stays for the
// workout screens, the rules both follow are media-core.ts). A built-in exercise draws its animation
// here (media/BuiltinMedia.solid.tsx). CustomMedia handles stored photos, GIFs and videos.
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { isCustomEx } from '../lib/exercises.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './Media.styles.ts'
import CustomMedia from './CustomMedia.solid.tsx'
import { LinkCard } from './LinkCard.solid.tsx'
import { OwnMediaFlip } from './OwnMediaFlip.solid.tsx'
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
  // Yours or the animation, whichever the exercise shows first, with a switch on the picture.
  const flip = () => (
    <Show when={own() && hasAnimation(props.ex) ? own() : null}>
      {(o) => <OwnMediaFlip exId={props.ex.id} showing={o().show} />}
    </Show>
  )
  return (
    <>
      <Switch fallback={<BuiltinMedia {...props} />}>
        <Match when={isCustomEx(props.ex)}>
          <CustomMedia {...props} />
        </Match>
        <Match when={ownFirst()}>
          {(o) => (
            <div {...sx('own-wrap', styles.ownWrap)}>
              <CustomMedia {...props} ex={{ ...props.ex, custom: true, media: o().m, url: undefined }} />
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
          {(url) => <LinkCard url={url} compact={props.compact} mini={!!props.minimizable && size() === 'mini'} />}
        </For>
      </Show>
    </>
  )
}
