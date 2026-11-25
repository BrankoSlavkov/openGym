import { smOf } from '../../../lib/exercises.ts'
import { MUSCLE_NAME, muscleWeightsOf, canonicalMuscle } from '../../../lib/muscles.ts'
import type { Ex } from '../shared/store.ts'

// The detail page's tags, in order: equipment, body part, then every involved muscle,
// primaries first. A word says once what it says: the body part "Chest" and the main muscle
// "Chest" of a bench press were two tags (QA 10-06), and a helper never repeats a main muscle.
// Each involved muscle's share of the exercise's total stimulus: the weights are
// normalised so the involved muscles add up to 100 %.
/** One tag of the exercise detail page. `other` is the muscles folded into "Other". */
export interface DetailTag {
  key: number
  label: string
  icon?: string
  acc?: boolean
  other?: { slug: string; label: string; pct: string }[]
}
export function detailTags(ex: Ex): DetailTag[] {
  const weights = muscleWeightsOf(ex)
  const total = Object.values(weights).reduce((sum, w) => sum + ((w || 0) > 0 ? w || 0 : 0), 0)
  const pctOf = (slug: string) => (total > 0 ? Math.round(((weights[slug] || 0) / total) * 100) + '%' : '0%')
  const seen = new Set<string>()
  const out: DetailTag[] = []
  // `key` lets a label that carries extra text (a percentage) still dedupe on the
  // underlying word, so "Chest 100 %" and "Chest 40 %" never both appear.
  const add = (label: string, extra?: Omit<DetailTag, 'key' | 'label'>, key?: string) => {
    const k = String(key != null ? key : label || '')
      .trim()
      .toLocaleLowerCase()
    if (!k || seen.has(k)) return false
    seen.add(k)
    out.push({ key: out.length, label, ...extra })
    return true
  }
  // 1) equipment, 2) body part (with the muscle's percentage folded in when the two are the
  //    same word, like "Chest"/"Chest"), 3) every involved muscle, primaries first.
  add(ex.eq || '', { icon: 'kettlebell' })
  const bpSlug = canonicalMuscle(ex.bp)
  const sameWord =
    bpSlug != null && ex.bp.trim().toLocaleLowerCase() === (MUSCLE_NAME[bpSlug] || bpSlug).trim().toLocaleLowerCase()
  const bpPct = sameWord && bpSlug && (weights[bpSlug] || 0) !== 0 ? ' ' + pctOf(bpSlug) : ''
  add(ex.bp + bpPct, { acc: true }, ex.bp)

  // One muscle list for the tag limit: primaries then supporting muscles, at most three tags
  // in total ("Other" counts as one). Three or fewer muscles all get their own tag; more fold
  // the rest into "Other". Marginal rounding keeps the visible percentages within ±1 of 100.
  const all: { slug: string; label: string; primary: boolean }[] = []
  const pushed = new Set<string>()
  const push = (raw: string, primary: boolean) => {
    const slug = canonicalMuscle(raw)
    if (!slug) return
    const label = MUSCLE_NAME[slug] || slug
    const key = label.toLocaleLowerCase()
    if (pushed.has(key)) return
    if (!((weights[slug] || 0) > 0)) return
    pushed.add(key)
    all.push({ slug, label, primary })
  }
  if (ex.bp === 'cardio' && (weights['cardiovascular system'] || 0) > 0) push('cardiovascular system', true)
  for (const s of ex.primaries?.length ? ex.primaries : ex.tg ? [ex.tg] : []) push(s, true)
  for (const s of ex.secondaries?.length ? ex.secondaries : smOf(ex)) push(s, false)
  const shown = all.length > 3 ? all.slice(0, 2) : all.slice(0, 3)
  const rest = all.slice(shown.length)
  for (const m of shown) add(m.label + ' ' + pctOf(m.slug), m.primary ? { icon: 'figureStrength' } : undefined, m.label)
  if (rest.length) {
    let restWeight = 0
    for (const m of rest) restWeight += weights[m.slug] || 0
    const restPct = total > 0 && restWeight > 0 ? Math.round((restWeight / total) * 100) : 0
    if (restPct > 0) {
      add('Other' + ' ' + restPct + '%', {
        other: rest.map((m) => ({ slug: m.slug, label: m.label, pct: pctOf(m.slug) })),
      })
    }
  }
  return out
}
