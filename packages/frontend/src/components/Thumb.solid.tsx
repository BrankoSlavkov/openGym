/** @jsxImportSource @solidjs/web */
// An exercise's thumbnail, in Solid (migration-plan.md, C2; the React Thumb is in Media.tsx). A still
// that will not load (offline and never cached, a lapsed session on a gated instance, a CDN hiccup)
// gets the same neutral tile as an exercise without media, instead of the browser's broken-image
// glyph in a list of them (#281). The failure is remembered per image, so a list that redraws does
// not ask again; a new exercise in the same slot tries its own. A custom exercise's own media, and
// your own media on a built-in, are still React (CustomThumb), drawn through an island.
import { createMemo, createSignal, Match, Switch } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { figureOf, imgSrc, isCustomEx } from '../lib/exercises.ts'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import Icon from './Icon.solid.tsx'
import { CustomThumb } from './react-media-parts.ts'
import { ownMediaId, ownMediaOf, type ThumbExercise } from './media-core.ts'

export type { ThumbExercise } from './media-core.ts'

function BuiltinThumb(props: { ex: ThumbExercise }) {
  const body = useStore.select((s) => figureOf(s.S))
  const src = createMemo(() => (props.ex.img ? imgSrc(props.ex, body()) : null))
  const [broken, setBroken] = createSignal<string | null>(null)
  return (
    <Switch
      fallback={
        <div class="thumb thumb-x">
          <Icon name="dumbbell" />
        </div>
      }
    >
      <Match when={src() !== broken() && src()}>
        {(s) => (
          <img
            class="thumb"
            loading="lazy"
            decoding="async"
            draggable={false}
            src={s()}
            alt=""
            onError={() => setBroken(s())}
          />
        )}
      </Match>
    </Switch>
  )
}

export default function Thumb(props: { ex: ThumbExercise }) {
  const id = () => ownMediaId(props.ex)
  const entry = useStore.select((s) => s.S.exMedia)
  const ownMedia = createMemo(() => {
    const i = id()
    const own = ownMediaOf(i, i ? entry()?.[i] : undefined)
    return own && own.show === 'own' ? own.m : null
  })
  return (
    <Switch fallback={<BuiltinThumb ex={props.ex} />}>
      <Match when={ownMedia()}>
        {(m) => <ReactIsland component={CustomThumb} props={{ ex: { custom: true, media: m() } }} />}
      </Match>
      <Match when={isCustomEx(props.ex)}>
        <ReactIsland component={CustomThumb} props={{ ex: props.ex }} />
      </Match>
    </Switch>
  )
}
