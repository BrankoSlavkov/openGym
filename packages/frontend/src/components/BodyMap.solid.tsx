/** @jsxImportSource @solidjs/web */
// The body map in Solid (migration-plan.md, D5a), the only body map since E3b:
// the front and back views, each muscle shaded by how hard it was worked. The geometry (fetched once
// for every map, React or Solid), the shapes and their classes are body-map-core.ts. A shape is made
// once per body; new levels or another selection only change its class and aria-pressed.
import { createMemo, createSignal, For, onSettled, Show } from 'solid-js'
import { levelsOf } from '../lib/muscles.ts'
import type { BodyView } from '../lib/body-geometry.ts'
import {
  activateMuscle,
  cachedBodyPaths,
  isSel,
  loadBodyPaths,
  muscleClass,
  muscleName,
  viewShapes,
  type BodyMapOptions,
  type Selection,
} from './body-map-core.ts'

function View(props: {
  view: BodyView
  levels: Record<string, number>
  onMuscle?: (slug: string) => void
  selected?: Selection
  /** The other view, whose muscles this one leaves to it for a keyboard and a screen reader. */
  silent?: BodyView
}) {
  const shapes = createMemo(() => {
    const silent = props.silent
    return viewShapes(props.view, silent && ((slug) => !!silent.p[slug]?.length))
  })
  return (
    <svg class="bm-v" viewBox={props.view.vb} role={props.onMuscle ? 'group' : 'img'}>
      <For each={shapes().outline}>{(s) => <path class="bm-sil" d={s.d} />}</For>
      <For each={shapes().muscles}>
        {(s) => {
          const heard = () => !!props.onMuscle && s.lead
          return (
            <path
              class={muscleClass(props.levels, s.slug, props.view, props.selected)}
              d={s.d}
              onClick={() => props.onMuscle?.(s.slug)}
              onKeyDown={(event) => {
                if (heard()) activateMuscle(event, s.slug, props.onMuscle)
              }}
              role={heard() ? 'button' : undefined}
              tabindex={heard() ? 0 : undefined}
              aria-label={heard() ? muscleName(s.slug) : undefined}
              aria-pressed={heard() ? (isSel(props.selected, s.slug) ? 'true' : 'false') : undefined}
              aria-hidden={props.onMuscle && !heard() ? 'true' : undefined}
            >
              <title>{muscleName(s.slug)}</title>
            </path>
          )
        }}
      </For>
    </svg>
  )
}

/**
 * `load` is effective sets per muscle (see lib/muscles.ts); shading is relative to the
 * hardest-worked muscle in that same load, so it always reads as a balance. Pass ordered
 * `{ at, level, exclusive? }` `thresholds` for a fixed absolute scale (recovery views use this to
 * keep their semantic bands stable); omitting it keeps the balance. `levels` hands over ready-made
 * steps instead (the live session map, lib/muscles.ts sessionLevels).
 */
export default function BodyMap(props: BodyMapOptions & { class?: string }) {
  const [paths, setPaths] = createSignal(cachedBodyPaths())
  onSettled(() => {
    if (cachedBodyPaths()) return
    let alive = true
    loadBodyPaths()
      .then((p) => {
        if (alive) setPaths(() => p)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  })
  const levels = createMemo(() => props.levels || levelsOf(props.load ?? {}, props.thresholds))
  const geometry = createMemo(() => {
    const p = paths()
    return p && (p[props.body ?? 'male'] || p.male)
  })
  return (
    <div class={'bodymap ' + (props.class ?? '')}>
      {/* Until the geometry lands the map keeps its height, so nothing below it jumps on arrival. */}
      <Show when={geometry()} fallback={<div class="bm-ph" aria-hidden="true" />}>
        {(g) => (
          <>
            <View view={g().front} levels={levels()} onMuscle={props.onMuscle} selected={props.selected} />
            <View
              view={g().back}
              levels={levels()}
              onMuscle={props.onMuscle}
              selected={props.selected}
              silent={g().front}
            />
          </>
        )}
      </Show>
    </div>
  )
}

export function BodyMapLegend() {
  return (
    <div class="hm-legend" aria-label="Less More">
      Less <div class="hm-c l0" />
      <div class="hm-c l1" />
      <div class="hm-c l2" />
      <div class="hm-c l3" />
      <div class="hm-c l4" /> More
    </div>
  )
}
