import { useEffect, useMemo, useState } from 'react'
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

// Front and back views of a body, each muscle shaded by how hard it was worked.
//
// The five shade steps are the same ones the activity heatmap uses (.hm-c.l0…l4), so
// "more accent = more training" means one thing everywhere in the app rather than two.
//
// The geometry is fetched on first render (body-map-core.ts, shared with BodyMap.solid.tsx). Until it
// lands the component renders nothing but keeps its height, so nothing below it jumps on arrival.
function useBodyPaths() {
  const [paths, setPaths] = useState(cachedBodyPaths)
  useEffect(() => {
    if (cachedBodyPaths()) return
    let alive = true
    loadBodyPaths()
      .then((p) => {
        if (alive) setPaths(p)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])
  return paths
}

function View({
  view,
  levels,
  onMuscle,
  selected,
  silent,
}: {
  view: BodyView
  levels: Record<string, number>
  onMuscle?: (slug: string) => void
  selected?: Selection
  silent?: BodyView
}) {
  const shapes = useMemo(() => viewShapes(view, silent && ((slug) => !!silent.p[slug]?.length)), [view, silent])
  return (
    <svg className="bm-v" viewBox={view.vb} role={onMuscle ? 'group' : 'img'}>
      {shapes.outline.map((s) => (
        <path key={s.key} className="bm-sil" d={s.d} />
      ))}
      {shapes.muscles.map((s) => {
        const heard = !!onMuscle && s.lead
        return (
          <path
            key={s.key}
            className={muscleClass(levels, s.slug, view, selected)}
            d={s.d}
            onClick={onMuscle ? () => onMuscle(s.slug) : undefined}
            onKeyDown={heard ? (event) => activateMuscle(event, s.slug, onMuscle) : undefined}
            role={heard ? 'button' : undefined}
            tabIndex={heard ? 0 : undefined}
            aria-label={heard ? muscleName(s.slug) : undefined}
            aria-pressed={heard ? isSel(selected, s.slug) : undefined}
            aria-hidden={onMuscle && !heard ? 'true' : undefined}
          >
            <title>{muscleName(s.slug)}</title>
          </path>
        )
      })}
    </svg>
  )
}

/**
 * <BodyMap load={{ chest: 12, … }} body="male" />
 * `load` is effective sets per muscle (see lib/muscles.js); shading is relative to
 * the hardest-worked muscle in that same load, so it always reads as a balance. Pass ordered
 * `{ at, level, exclusive? }` `thresholds` for a fixed absolute scale (recovery views use this
 * to keep their semantic bands stable); omitting it preserves the balance behavior. `levels`
 * hands over ready-made steps instead (the live session map, lib/muscles.js sessionLevels).
 */
export default function BodyMap({
  load = {},
  thresholds,
  levels: given,
  body = 'male',
  onMuscle,
  selected,
  className = '',
}: BodyMapOptions & { className?: string }) {
  const paths = useBodyPaths()
  const levels = given || levelsOf(load, thresholds)
  const g = paths && (paths[body] || paths.male)
  return (
    <div className={'bodymap ' + className}>
      {g ? (
        <>
          <View view={g.front} levels={levels} onMuscle={onMuscle} selected={selected} />
          <View view={g.back} levels={levels} onMuscle={onMuscle} selected={selected} silent={g.front} />
        </>
      ) : (
        <div className="bm-ph" aria-hidden="true" />
      )}
    </div>
  )
}

export function BodyMapLegend() {
  return (
    <div className="hm-legend" aria-label={`${'Less'} ${'More'}`}>
      Less <div className="hm-c l0" />
      <div className="hm-c l1" />
      <div className="hm-c l2" />
      <div className="hm-c l3" />
      <div className="hm-c l4" /> More
    </div>
  )
}
