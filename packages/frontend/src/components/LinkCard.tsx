/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { linkCardClass, linkCardInfo, openExternal, type LinkCardProps } from './custom-media-core.ts'
import Icon from './Icon.solid.tsx'
import YouTubeVideo from './YouTubeVideo.solid.tsx'

export function LinkCard(props: LinkCardProps) {
  const info = createMemo(() => linkCardInfo(props.url))
  return (
    <Show when={info()}>
      {(link) => (
        <Show
          when={link().videoId}
          keyed
          fallback={
            <button
              type="button"
              class={linkCardClass(props.compact, props.mini)}
              data-swipe-ignore
              onClick={(event) => {
                event.stopPropagation()
                openExternal(link().href)
              }}
            >
              <span class="exlink-icon">
                <Icon name={link().video ? 'play' : 'link'} />
              </span>
              <span class="exlink-meta">
                <span class="exlink-title">{link().video ? 'Watch video' : 'Open link'}</span>
                <Show when={!props.mini && link().host}>
                  <span class="exlink-sub" dir="ltr">
                    {link().host}
                  </span>
                </Show>
              </span>
              <Icon name="chevronRight" class="exlink-arr" />
            </button>
          }
        >
          {(id) => <YouTubeVideo videoId={id} compact={props.compact} mini={props.mini} />}
        </Show>
      )}
    </Show>
  )
}
