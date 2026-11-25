// Which machines a gym has (#923, the idea and the research by hamidrezahanafi).
//
// "Leverage machine" is one equipment value for 279 exercises: leg press, leg extension, pec deck,
// lat pulldown and the rest. A profile that ticks it gets all of them, one that does not gets none,
// and real gyms are somewhere in between. So every catalogue row on a machine carries the machine
// it needs (`mk`, catalogue "machineKind", one per exercise, checked by scripts/catalogue/validate.ts
// and by machine-kinds.test.ts), and a profile may list the kinds it has:
//
//   equipProfiles: [{ id, name, equipment, machines: ['leg-press', 'lat-pulldown'], … }]
//
// An empty or missing list means "no refinement": the four machine equipment values decide, as
// they always did, so nothing changes for a profile saved before this. Once the list has kinds,
// the kinds are what decides for every catalogue machine exercise, across equipment values: ticking
// "Leg press" brings the lever, the 45° sled and the vertical one alike, with no need to know that
// the 45° one is filed under "sled machine". The profile's machine equipment values are kept in
// step (machineFields), so an older app that only knows them still filters about right.
//
// A kind spans equipment values but never kit: a Smith leg press is done in a Smith machine, so it
// is "smith". "none" is an "assisted" row that needs no machine at all (a partner, a band, a towel);
// it stays available under a refined profile, the way body weight does.
import { EXDB } from './exercises-data.ts'
import type { EquipProfile } from './domain-types.ts'

/** One machine kind a gym can have. */
export interface MachineKind {
  id: string
  group: string
  icon: string
  label: () => string
  aliases: string[]
}
/** The profile fields the machine helpers read. */
export type MachineProfile = Partial<Pick<EquipProfile, 'id' | 'machines' | 'equipment'>>
/** What machineKindOf reads of an exercise. */
export interface MachineEx {
  eq?: string
  mk?: string
}

export const MACHINE_EQ: readonly string[] = ['leverage machine', 'sled machine', 'smith machine', 'assisted']
export const NO_MACHINE = 'none'

// The groups the picker shows, in order.
export const MACHINE_GROUPS: readonly { id: string; label: () => string }[] = [
  { id: 'legs', label: () => 'Legs' },
  { id: 'push', label: () => 'Push' },
  { id: 'pull', label: () => 'Pull' },
  { id: 'racks', label: () => 'Smith and assisted' },
  { id: 'more', label: () => 'Everything else' },
]

// One card per kind: its group, an equipment icon (no exercise pictures, on purpose) and the words
// people type for it. Aliases are matched as typed, in English and lowercase; the translated label
// is searched too.
export const MACHINE_KINDS: readonly MachineKind[] = [
  {
    id: 'leg-press',
    group: 'legs',
    icon: 'legs',
    label: () => 'Leg press',
    aliases: ['lp', '45', '45 degree', 'sled', 'horizontal', 'vertical'],
  },
  { id: 'hack-squat', group: 'legs', icon: 'legs', label: () => 'Hack squat', aliases: ['hack', 'reverse hack'] },
  {
    id: 'squat-machine',
    group: 'legs',
    icon: 'legs',
    label: () => 'Squat machine',
    aliases: ['pendulum', 'v-squat', 'v squat', 'power squat', 'seated squat'],
  },
  { id: 'belt-squat', group: 'legs', icon: 'legs', label: () => 'Belt squat', aliases: ['belt'] },
  {
    id: 'leg-extension',
    group: 'legs',
    icon: 'legs',
    label: () => 'Leg extension',
    aliases: ['quad', 'knee extension'],
  },
  {
    id: 'leg-curl',
    group: 'legs',
    icon: 'legs',
    label: () => 'Leg curl',
    aliases: ['hamstring', 'lying curl', 'seated curl'],
  },
  {
    id: 'calf-raise',
    group: 'legs',
    icon: 'steps',
    label: () => 'Calf machine',
    aliases: ['calf', 'calves', 'donkey', 'toe raise'],
  },
  {
    id: 'hip-thrust',
    group: 'legs',
    icon: 'legs',
    label: () => 'Hip thrust machine',
    aliases: ['glute bridge', 'thrust'],
  },
  {
    id: 'hip-abduction',
    group: 'legs',
    icon: 'legs',
    label: () => 'Hip abductor and adductor',
    aliases: ['abduction', 'adduction', 'inner thigh', 'outer thigh', 'abductor', 'adductor'],
  },
  {
    id: 'glute-machine',
    group: 'legs',
    icon: 'figureStrength',
    label: () => 'Glute kickback',
    aliases: ['kickback', 'glute', 'hip extension', 'reverse hyper'],
  },
  {
    id: 'chest-press',
    group: 'push',
    icon: 'machine',
    label: () => 'Chest press',
    aliases: ['bench press machine', 'incline press', 'chest'],
  },
  {
    id: 'pec-deck',
    group: 'push',
    icon: 'machine',
    label: () => 'Pec deck and rear delt fly',
    aliases: ['fly', 'butterfly', 'reverse fly', 'rear delt'],
  },
  {
    id: 'shoulder-press',
    group: 'push',
    icon: 'machine',
    label: () => 'Shoulder press',
    aliases: ['military', 'overhead press', 'ohp'],
  },
  {
    id: 'lateral-raise',
    group: 'push',
    icon: 'machine',
    label: () => 'Lateral raise machine',
    aliases: ['lateral', 'side raise', 'delts'],
  },
  {
    id: 'triceps-machine',
    group: 'push',
    icon: 'arm',
    label: () => 'Triceps and dip machine',
    aliases: ['triceps', 'dip', 'extension'],
  },
  {
    id: 'lat-pulldown',
    group: 'pull',
    icon: 'pullup',
    label: () => 'Lat pulldown',
    aliases: ['pulldown', 'lats', 'high row'],
  },
  {
    id: 'seated-row',
    group: 'pull',
    icon: 'machine',
    label: () => 'Row machine',
    aliases: ['seated row', 'low row', 'chest supported row', 'row'],
  },
  {
    id: 't-bar-row',
    group: 'pull',
    icon: 'barbell',
    label: () => 'T-bar row',
    aliases: ['t bar', 'tbar', 'chest supported t-bar'],
  },
  {
    id: 'biceps-curl',
    group: 'pull',
    icon: 'arm',
    label: () => 'Biceps curl machine',
    aliases: ['preacher', 'biceps', 'curl'],
  },
  {
    id: 'back-extension',
    group: 'pull',
    icon: 'figureStrength',
    label: () => 'Back extension and GHD',
    aliases: ['hyperextension', 'ghd', 'glute ham', 'roman chair'],
  },
  { id: 'smith', group: 'racks', icon: 'barbell', label: () => 'Smith machine', aliases: ['smith'] },
  {
    id: 'assisted-pullup',
    group: 'racks',
    icon: 'pullup',
    label: () => 'Assisted pull-up and dip',
    aliases: ['gravitron', 'assisted', 'pull-up', 'chin-up', 'dip'],
  },
  {
    id: 'ab-machine',
    group: 'more',
    icon: 'abs',
    label: () => 'Ab and twist machines',
    aliases: ['crunch', 'abs', 'torso rotation', 'twist'],
  },
  {
    id: 'push-sled',
    group: 'more',
    icon: 'figureRun',
    label: () => 'Push and pull sled',
    aliases: ['prowler', 'power sled', 'drag'],
  },
  {
    id: 'cardio',
    group: 'more',
    icon: 'bike',
    label: () => 'Cardio machines',
    aliases: ['treadmill', 'bike', 'rower', 'stepper', 'cross trainer'],
  },
  {
    id: 'pilates',
    group: 'more',
    icon: 'stretch',
    label: () => 'Pilates reformer',
    aliases: ['reformer', 'pilates'],
  },
  {
    id: 'other',
    group: 'more',
    icon: 'machine',
    label: () => 'All other machines',
    aliases: ['neck', 'shrug', 'pullover', 'gripper', 'other'],
  },
]
export const KIND_IDS: readonly string[] = MACHINE_KINDS.map((k) => k.id)
export const KIND_BY_ID: Readonly<Record<string, MachineKind>> = Object.fromEntries(MACHINE_KINDS.map((k) => [k.id, k]))
const KNOWN = new Set(KIND_IDS)

/** The machine a catalogue exercise needs: a kind id, NO_MACHINE, or null (not a machine, or a custom one). */
export function machineKindOf(ex?: MachineEx | null | undefined): string | null {
  if (!ex || ex.eq == null || !MACHINE_EQ.includes(ex.eq)) return null
  return ex.mk != null && (ex.mk === NO_MACHINE || KNOWN.has(ex.mk)) ? ex.mk : null
}

/** A profile's machine kinds, cleaned (a backup or another device may hold anything): known ids, each once. */
export function profileMachines(p?: MachineProfile | null | undefined): string[] {
  const list = Array.isArray(p?.machines) ? p.machines : []
  return KIND_IDS.filter((id) => list.includes(id))
}

// How many catalogue exercises each kind has, and which equipment values it spans.
export const KIND_COUNT: Record<string, number> = {}
const KIND_EQ: Record<string, Set<string>> = {}
const catalogue: readonly (MachineEx & { eq: string })[] = EXDB
for (const e of catalogue) {
  const k = machineKindOf(e)
  if (!k || k === NO_MACHINE) continue
  KIND_COUNT[k] = (KIND_COUNT[k] || 0) + 1
  ;(KIND_EQ[k] = KIND_EQ[k] || new Set()).add(e.eq)
}

/** The kinds an equipment list already reaches, before any refinement: a kind with a row on ticked kit. */
export function kindsForEquipment(equipment?: readonly string[] | null | undefined): string[] {
  const have = new Set(equipment || [])
  return KIND_IDS.filter((k) => [...(KIND_EQ[k] || [])].some((eq) => have.has(eq)))
}

/** The machines a profile counts as having: its own list, or what its equipment reaches. */
export function machinesOf(p?: MachineProfile | null | undefined): string[] {
  const own = profileMachines(p)
  return own.length ? own : kindsForEquipment(p?.equipment)
}

/**
 * The profile fields for a chosen set of kinds: `machines` as chosen, and the machine equipment
 * values in step with it (ticked where a chosen kind has exercises), so an app that knows only
 * equipment values still filters about right. No kinds at all means no machines: the list is
 * emptied (an empty list is "no refinement") and the machine values are unticked instead.
 */
export function machineFields(
  equipment?: readonly string[] | null | undefined,
  kinds?: readonly string[] | null | undefined,
): { equipment: string[]; machines: string[] } {
  const chosen = KIND_IDS.filter((id) => (kinds || []).includes(id))
  const rest = (equipment || []).filter((e) => !MACHINE_EQ.includes(e))
  const eqs = MACHINE_EQ.filter((eq) => chosen.some((k) => KIND_EQ[k]?.has(eq)))
  return { equipment: [...rest, ...eqs], machines: chosen }
}

/** A short line for the profile: "All machines", "No machines", "14 machines". */
export function machinesSummary(p?: MachineProfile | null | undefined): string {
  const n = machinesOf(p).length
  if (n === KIND_IDS.length) return 'All machines'
  if (!n) return 'No machines'
  return n === 1 ? `${n} machine` : `${n} machines`
}

/** Kinds matching a search: the translated name, the English one, or an alias. */
export function searchKinds(q: unknown): readonly MachineKind[] {
  const s = String(q || '')
    .trim()
    .toLowerCase()
  if (!s) return MACHINE_KINDS
  return MACHINE_KINDS.filter(
    (k) =>
      k.label().toLowerCase().includes(s) ||
      k.id.replace(/-/g, ' ').includes(s) ||
      k.aliases.some((a) => a.includes(s) || (s.length > 2 && s.includes(a) && a.length > 2)),
  )
}

/**
 * "Not at my gym": the profile fields with one kind taken out. A profile with no list yet starts
 * from what its equipment reaches, so taking out the leg extension keeps every other machine it
 * had. Taking out the last one leaves no machines (see machineFields). Null when the kind was not
 * there to take out.
 */
export function withoutKind(
  p: MachineProfile | null | undefined,
  kind: string,
): { equipment: string[]; machines: string[] } | null {
  const have = machinesOf(p)
  if (!have.includes(kind)) return null
  return machineFields(
    p?.equipment,
    have.filter((k) => k !== kind),
  )
}

/** The kind a "Not at my gym" button would take out of profile `p` for exercise `ex`, or null. */
export function removableKind(p?: MachineProfile | null | undefined, ex?: MachineEx | null | undefined): string | null {
  if (!p || !p.id) return null
  const k = machineKindOf(ex)
  return k && k !== NO_MACHINE && machinesOf(p).includes(k) ? k : null
}
