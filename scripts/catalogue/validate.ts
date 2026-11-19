#!/usr/bin/env node
// Checks catalogue/ (run by CI on every pull request, and by build.ts before it writes anything):
//
//   node scripts/catalogue/validate.ts
//
// Problems are printed one per line as "<file>: <what is wrong>", so a contributor sees exactly
// which exercise to fix.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { ExerciseCategory } from '../../packages/shared/src/domain/exercise.ts'

const list = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean)

// The words the app filters, maps and translates. A new value needs app support first (a muscle
// the body map can draw, an equipment chip with a translation), so it is added here on purpose.
export const BODY_PARTS = list('back, cardio, chest, lower arms, lower legs, neck, shoulders, upper arms, upper legs, waist, full body')
export const EQUIPMENT = list('body weight, dumbbell, cable, barbell, leverage machine, band, smith machine, kettlebell, weighted, stability ball, ez barbell, assisted, sled machine, medicine ball, rope, roller, massage ball, resistance band, bosu ball, olympic barbell, wheel roller, upper body ergometer, skierg machine, hammer, stationary bike, tire, trap bar, elliptical machine, stepmill machine, suspension trainer, sandbag, landmine, weight plate, clubbell, macebell')
// The shoulder names its head since 1.4.5 (#638, split-delts.ts); plain "delts" and "shoulders"
// still read as the whole shoulder, for an exercise whose head nobody has decided yet.
export const TARGETS = list('abs, pectorals, biceps, glutes, front delts, side delts, rear delts, delts, triceps, upper back, lats, calves, quads, forearms, cardiovascular system, hamstrings, spine, traps, adductors, serratus anterior, abductors, levator scapulae, obliques, hip flexors, shins')
export const SECONDARY = list('front delts, side delts, rear delts, shoulders, deltoids, rear deltoids, rotator cuff, chest, upper chest, triceps, biceps, brachialis, forearms, wrists, wrist flexors, wrist extensors, grip muscles, back, upper back, lats, latissimus dorsi, rhomboids, trapezius, traps, lower back, core, abdominals, obliques, lower abs, hip flexors, glutes, quadriceps, hamstrings, adductors, inner thighs, groin, calves, soleus, shins, ankles, ankle stabilizers, feet, hands, sternocleidomastoid')
export const CATEGORIES = list('strength, stretching, mobility, plyometrics, cardio, olympic, calisthenics, pilates, yoga, combat, isometric, rehab')
export const MUSCLES = list('trapezius, front-delts, side-delts, rear-delts, deltoids, chest, lats, upper-back, serratus, biceps, triceps, forearm, abs, obliques, lower-back, gluteal, quadriceps, hamstring, adductors, hip-flexors, calves, tibialis')
// Kit the equipment field cannot name because the exercise's own equipment is something else: a
// dumbbell fly also needs a bench, an inverted row a bar. The app's profile checklist has these
// two (frontend/src/lib/equipment.ts ACCESSORIES), and reads most of them off the name.
export const NEEDS = list('bench, pull-up bar')
// The machine an exercise is done on (#923), for the four equipment values that are machines. An
// equipment profile can then say "leg press yes, leg extension no". One kind per exercise: the
// machine you need to do it, so a 45° sled leg press and a lever leg press are both "leg-press",
// while a Smith leg press is "smith". "other" is the named fallback for a machine that has no card
// of its own; "none" marks an "assisted" row that needs no machine (a partner, a band, a towel).
// The app's cards (frontend/src/lib/machine-kinds.ts) hold the same list, a test compares them.
export const MACHINE_EQUIPMENT = list('leverage machine, sled machine, smith machine, assisted')
export const MACHINE_KINDS = list('leg-press, hack-squat, squat-machine, belt-squat, leg-extension, leg-curl, calf-raise, hip-thrust, hip-abduction, glute-machine, chest-press, pec-deck, shoulder-press, lateral-raise, triceps-machine, lat-pulldown, seated-row, t-bar-row, biceps-curl, back-extension, smith, assisted-pullup, ab-machine, push-sled, cardio, pilates, other, none')
const KEYS = ['id', 'name', 'bodyPart', 'equipment', 'machineKind', 'target', 'secondaryMuscles', 'category', 'hold', 'track', 'needs', 'description', 'instructions', 'muscleMap', 'femaleVariant', 'maleVariant', 'variantOf', 'textSource']

export interface CatalogueMuscleMap {
  bodyPart?: string | null
  primaries?: string[] | null
  secondaries?: string[] | null
  weights?: Record<string, number> | null
}

export interface ExerciseSource {
  id: string
  name: string
  bodyPart: string
  equipment: string
  target: string
  secondaryMuscles: string[]
  category?: ExerciseCategory | null
  machineKind?: string | null
  hold?: true | null
  track?: 'distance' | null
  needs?: string[] | null
  description: string
  instructions: string[]
  muscleMap?: CatalogueMuscleMap | null
  femaleVariant?: string
  maleVariant?: string
  variantOf?: undefined
  textSource?: string
}

export interface VariantSource {
  id: string
  variantOf: string
  femaleVariant?: string
  maleVariant?: string
}

export type CatalogueSource = ExerciseSource | VariantSource

const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
const member = (set: readonly string[], value: unknown): value is string => typeof value === 'string' && set.includes(value)
const isText = (s: unknown): s is string => typeof s === 'string' && s.trim() === s && s.length > 0

export function validateCatalogue(dir: string) {
  const problems: string[] = []
  const exercises: CatalogueSource[] = []
  const exDir = path.join(dir, 'exercises')
  const say = (file: string, msg: string) => problems.push(`${file}: ${msg}`)
  for (const f of fs.readdirSync(exDir).sort()) {
    const file = 'catalogue/exercises/' + f
    if (!/^\d{4,5}\.json$/.test(f)) { say(file, 'file name must be the exercise id, e.g. 0001.json'); continue }
    let e: unknown
    try {
      e = JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8'))
    } catch (err) {
      say(file, 'not valid JSON: ' + (err instanceof Error ? err.message : String(err)))
      continue
    }
    if (!object(e)) { say(file, 'expected an exercise object'); continue }
    const before = problems.length
    if (e.id !== f.slice(0, -5)) say(file, `"id" must be "${f.slice(0, -5)}"`)
    for (const k of Object.keys(e)) if (!KEYS.includes(k)) say(file, `unknown field "${k}"`)
    for (const key of ['femaleVariant', 'maleVariant', 'variantOf', 'textSource']) {
      if (e[key] !== undefined && !isText(e[key])) say(file, `"${key}" must be text`)
    }
    if (e.variantOf) {
      // A drawing of another exercise has no text of its own.
      if (problems.length === before) exercises.push(e as VariantSource & Record<string, unknown>)
      continue
    }
    if (!isText(e.name) || e.name !== e.name.toLowerCase()) say(file, '"name" must be lowercase text without surrounding spaces')
    if (!member(BODY_PARTS, e.bodyPart)) say(file, `"bodyPart" must be one of: ${BODY_PARTS.join(', ')}`)
    if (!member(EQUIPMENT, e.equipment)) say(file, `"equipment" must be one of: ${EQUIPMENT.join(', ')}`)
    if (member(MACHINE_EQUIPMENT, e.equipment) ? !member(MACHINE_KINDS, e.machineKind) : e.machineKind != null)
      say(file, member(MACHINE_EQUIPMENT, e.equipment)
        ? `"machineKind" must be one of: ${MACHINE_KINDS.join(', ')} (a machine exercise needs one; "other" when no card fits)`
        : '"machineKind" is only for machine equipment (' + MACHINE_EQUIPMENT.join(', ') + ')')
    if (!member(TARGETS, e.target)) say(file, `"target" must be one of: ${TARGETS.join(', ')}`)
    if (!Array.isArray(e.secondaryMuscles) || e.secondaryMuscles.some(m => !member(SECONDARY, m)))
      say(file, `"secondaryMuscles" must be a list of: ${SECONDARY.join(', ')}`)
    if (e.category != null && !member(CATEGORIES, e.category)) say(file, `"category" must be one of: ${CATEGORIES.join(', ')}`)
    if (e.hold != null && e.hold !== true) say(file, '"hold" is true (an exercise only ever held, logged by time) or left out')
    // Carries, sleds and sprints planned in metres (Reddit, #1011/#1012): the app starts them by distance.
    if (e.track != null && e.track !== 'distance') say(file, '"track" is "distance" (a carry, a sled or a sprint, logged in metres) or left out')
    if (e.track != null && e.hold) say(file, '"track" and "hold" do not go together: a hold is logged by time')
    if (e.needs != null && (!Array.isArray(e.needs) || !e.needs.length || e.needs.some(x => !member(NEEDS, x)) || new Set(e.needs).size !== e.needs.length))
      say(file, `"needs" is a list of: ${NEEDS.join(', ')} (kit the name does not mention), or left out`)
    if (typeof e.description !== 'string') say(file, '"description" must be text (may be empty)')
    if (!Array.isArray(e.instructions) || e.instructions.some(s => !isText(s))) say(file, '"instructions" must be a list of steps (text)')
    if (e.textSource !== 'exercisedb') {
      // Text written for openGym follows the app's copy rules; the imported text is left as it came.
      const steps: unknown[] = Array.isArray(e.instructions) ? e.instructions : []
      const texts = [e.name, e.description, ...steps]
      if (texts.some(s => typeof s === 'string' && s.includes('—'))) say(file, 'no em dash (—) in exercise text, use a comma or a full stop')
      if (!e.description) say(file, '"description" is empty')
      if (steps.length < 2) say(file, '"instructions" needs at least two steps')
    }
    if (object(e.muscleMap)) {
      const m = e.muscleMap
      for (const k of ['primaries', 'secondaries']) {
        const muscles = m[k]
        if (muscles != null && (!Array.isArray(muscles) || muscles.some(x => !member(MUSCLES, x)))) say(file, `"muscleMap.${k}" must list body-map muscles: ${MUSCLES.join(', ')}`)
      }
      if (m.bodyPart != null && !member(BODY_PARTS, m.bodyPart)) say(file, '"muscleMap.bodyPart" is not a body part')
      if (m.weights != null && (!object(m.weights) || Object.entries(m.weights).some(([k, v]) => !MUSCLES.includes(k) || typeof v !== 'number' || v < 0 || v > 1))) say(file, '"muscleMap.weights" maps body-map muscles to numbers from 0 to 1')
    } else if (e.muscleMap != null) {
      say(file, '"muscleMap" must be an object')
    }
    if (problems.length === before) exercises.push(e as ExerciseSource & Record<string, unknown>)
  }
  const ids = new Map(exercises.map(e => [e.id, e]))
  for (const e of exercises) {
    const file = `catalogue/exercises/${e.id}.json`
    // A female drawing is either a hidden entry of this exercise ("variantOf") or, for two
    // exercises that both shipped before v1.4.0 and keep their own ids, the other one pointing back.
    const fem = e.femaleVariant ? ids.get(e.femaleVariant) : undefined
    if (e.femaleVariant && fem?.variantOf !== e.id && fem?.maleVariant !== e.id) say(file, `"femaleVariant" ${e.femaleVariant} must be an entry with "variantOf": "${e.id}" or "maleVariant": "${e.id}"`)
    if (e.maleVariant && ids.get(e.maleVariant)?.femaleVariant !== e.id) say(file, `"maleVariant" ${e.maleVariant} must name this entry as its "femaleVariant"`)
    if (e.variantOf && ids.get(e.variantOf)?.femaleVariant !== e.id) say(file, `"variantOf" ${e.variantOf} must name this entry as its "femaleVariant"`)
  }
  const seen = new Map<string, string>()
  for (const e of exercises) {
    if (e.variantOf !== undefined) continue
    if (seen.has(e.name) && e.textSource !== 'exercisedb') say(`catalogue/exercises/${e.id}.json`, `name "${e.name}" is already used by ${seen.get(e.name)}`)
    else seen.set(e.name, e.id)
  }

  return { exercises, problems }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../catalogue')
  const { exercises, problems } = validateCatalogue(dir)
  if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problem(s)`); process.exit(1) }
  console.log(`catalogue OK: ${exercises.length} entries`)
}
