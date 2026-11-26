// The pyramid rows' edits on the config sheet's draft (CONTEXT.md "Pyramid sets"), framework-free:
// one rep target per set, with its own rest and weight. migration-plan.md, B7.
import { flatFromPyramid, pyramidFromFlat } from '../../../lib/pyramid.ts'
import type { ConfigDraft } from '../config/progression-core.ts'

type Target = number | 'max'

export const setPyramidAt = (x: ConfigDraft, i: number, v: Target): ConfigDraft => ({
  ...x,
  pyramid: (x.pyramid || []).map((p, j) => (j === i ? v : p)),
})

/** A per-set list (rest or weight) as long as the pyramid, with set `i` at `v`. */
const listWith = (x: ConfigDraft, list: number[] | undefined, i: number, v: number) => {
  const out = Array.from({ length: (x.pyramid || []).length }, (_, j) => (list || [])[j] || 0)
  out[i] = v
  return out
}
export const setPyramidRestAt = (x: ConfigDraft, i: number, v: number): ConfigDraft => ({
  ...x,
  pyramidRest: listWith(x, x.pyramidRest, i, v),
})
export const setPyramidWeightAt = (x: ConfigDraft, i: number, v: number): ConfigDraft => ({
  ...x,
  pyramidWeight: listWith(x, x.pyramidWeight, i, v),
})

export const removePyramidSet = (x: ConfigDraft, i: number): ConfigDraft => ({
  ...x,
  pyramid: (x.pyramid || []).filter((_, j) => j !== i),
  pyramidRest: x.pyramidRest?.filter((_, j) => j !== i),
  pyramidWeight: x.pyramidWeight?.filter((_, j) => j !== i),
})

/** Presets replace the list (and its rests and weights) in one tap; the sheet is not saved until Save. */
export const pyramidPreset = (x: ConfigDraft, preset: readonly Target[]): ConfigDraft => ({
  ...x,
  pyramid: [...preset],
  pyramidRest: undefined,
  pyramidWeight: undefined,
})

export function addPyramidSet(x: ConfigDraft): ConfigDraft {
  const py = x.pyramid || []
  const last = py[py.length - 1]
  return {
    ...x,
    pyramid: last === undefined ? py : [...py, last],
    // The new set copies the last one's rest too, like its target.
    pyramidRest: x.pyramidRest?.length
      ? [...py.map((_, j) => x.pyramidRest?.[j] || 0), x.pyramidRest[py.length - 1] || 0]
      : x.pyramidRest,
    pyramidWeight: x.pyramidWeight?.length
      ? [...py.map((_, j) => x.pyramidWeight?.[j] || 0), x.pyramidWeight[py.length - 1] || 0]
      : x.pyramidWeight,
  }
}

// Off keeps the list as `pyramidDraft`, so a stray tap does not lose it before Save (save writes
// neither field unless the toggle is on).
export const togglePyramid = (x: ConfigDraft, on: boolean): ConfigDraft =>
  on
    ? { ...x, pyramid: x.pyramidDraft || pyramidFromFlat(x), intensifier: undefined }
    : { ...x, ...flatFromPyramid(x.pyramid || []), pyramidDraft: x.pyramid, pyramid: undefined }
