/** @jsxImportSource @solidjs/web */
import { createMemo, Match, Show, Switch } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { files, metaOf, oneFile, payloadOf } from './community-model.ts'
import PlayButton from './PlayButton.solid.tsx'
import Pic from './Pic.solid.tsx'

export default function Preview(props: { item: SharedItem; big?: boolean }) {
  const p = createMemo(() => payloadOf(props.item))
  const meta = createMemo(() => metaOf(props.item.type))
  const still = createMemo(() => {
    const type = props.item.type
    const media =
      type === 'exercise'
        ? oneFile(p().media)
        : type === 'photo' || type === 'progress' || type === 'formvideo'
          ? files(p().media)[0]
          : null
    return media?.poster || (media?.kind !== 'video' ? media : null)
  })
  const flame = () => p().flame
  const freeze = () => p().freeze
  const sound = () => (props.item.type === 'sound' ? p().m : undefined)
  return (
    <Switch
      fallback={
        <div {...sx(null, x.pre, props.big && x.preBig)} style={{ color: meta()?.tint }}>
          <Icon name={meta()?.icon || 'star'} />
        </div>
      }
    >
      <Match when={sound()}>
        <div {...sx(null, x.pre, x.preSound)}>
          <Show when={sound()} keyed>
            {(m) => <PlayButton hash={m.hash} size={m.size} />}
          </Show>
        </div>
      </Match>
      <Match when={still()}>
        {(file) => (
          <div {...sx(null, x.pre, props.big && x.preBig)}>
            <Pic hash={file().hash} size={file().size} />
          </div>
        )}
      </Match>
      <Match when={props.item.type === 'look'}>
        <div {...sx(null, x.pre, x.preLook, props.big && x.preBig)} style={{ '--look': flame()?.c || 'var(--orange)' }}>
          <Show when={flame()}>
            {(f) =>
              /^[A-Za-z]/.test(f().v) ? (
                <Icon name={f().v} style={{ color: f().c }} />
              ) : (
                <span {...sx(null, x.emoji)}>{f().v}</span>
              )
            }
          </Show>
          <Show when={freeze()}>
            {(z) =>
              /^[A-Za-z]/.test(z().v) ? (
                <Icon name={z().v} style={{ color: z().c }} />
              ) : (
                <span {...sx(null, x.emoji)}>{z().v}</span>
              )
            }
          </Show>
          <Show when={!flame() && !freeze()}>
            <span
              {...sx(null, x.swatch)}
              style={{ background: p().accent?.startsWith('#') ? p().accent : 'var(--acc)' }}
            />
          </Show>
        </div>
      </Match>
    </Switch>
  )
}
