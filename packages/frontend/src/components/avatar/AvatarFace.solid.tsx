/** @jsxImportSource @solidjs/web */
/**
 * The round face (migration-plan.md, D1; the React one stays in Avatar.tsx for the Settings root until
 * D4): the photo, else the built-in picture, else the name's first letter, else the person icon.
 * `name` is whose letter to show (null: no letter, the icon). Decorative; the name is always written
 * beside it.
 */
import { createMemo, createSignal, Match, Switch } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { avatarOf, initialOf } from '../../lib/avatar.ts'
import Glyph from '../Glyph.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { createMediaUrl } from '../create-media-url.solid.ts'

export function AvatarFace(props: { name?: string | null; class?: string }) {
  const raw = useStore.select((s) => s.S.avatar)
  const a = createMemo(() => avatarOf({ avatar: raw() }))
  const photo = createMemo(() => {
    const v = a()
    return v?.type === 'photo' ? v.m : null
  })
  const media = createMediaUrl(photo)
  const [broken, setBroken] = createSignal<string | null>(null)
  const initial = () => initialOf(props.name ?? null)
  const url = createMemo(() => {
    const m = media()
    return photo() && m.status === 'ready' && m.url && broken() !== m.url ? m.url : null
  })
  const kind = createMemo(() => {
    const v = a()
    return url() ? 'photo' : v?.type === 'preset' ? 'preset' : initial() ? 'letter' : 'none'
  })
  const preset = createMemo(() => {
    const v = a()
    return v?.type === 'preset' ? v : null
  })
  return (
    <span
      class={(props.class ?? 'sp-avatar') + (kind() !== 'none' ? ' on' : '') + ' av-' + kind()}
      aria-hidden="true"
      data-avatar={kind()}
    >
      <Switch fallback={initial() || <Icon name="personCircle" />}>
        <Match when={url()}>
          {(u) => <img src={u()} alt="" draggable={false} decoding="async" onError={() => setBroken(u())} />}
        </Match>
        <Match when={kind() === 'preset' && preset()}>{(p) => <Glyph icon={p().icon} emoji={p().emoji} />}</Match>
      </Switch>
    </span>
  )
}
