// "Not at my gym" (#923): taking a machine exercise's machine off the active gym's list, with Undo.
// Shared by the React NotHereButton (MachinePicker.tsx) and the Solid one (NotHereButton.solid.tsx).
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameText } from '../lib/format.ts'
import { KIND_BY_ID, removableKind, withoutKind, type MachineEx, type MachineProfile } from '../lib/machine-kinds.ts'

export type NotHereEx = MachineEx & NonNullable<Parameters<typeof exerciseNameText>[0]>

/** The button's words for this exercise in this gym, or null when it has no machine to take out. */
export function notHereLabel(profile: MachineProfile | null | undefined, ex: NotHereEx | null | undefined) {
  const kind = removableKind(profile, ex)
  return kind ? `Not at my gym: ${KIND_BY_ID[kind]?.label() ?? kind}` : null
}

/**
 * "Not at my gym": takes the exercise's machine out of profile `profileId`, with Undo. The undo
 * puts back exactly the two fields it changed (the machine list and the machine equipment values).
 */
export function notAtMyGym(profileId: string, ex: NotHereEx): boolean {
  const st = useStore.getState()
  const p = (st.S.equipProfiles || []).find((x) => x && x.id === profileId)
  const kind = removableKind(p, ex)
  const next = kind && withoutKind(p, kind)
  if (!p || !kind || !next) return false
  const before = { equipment: p.equipment, had: 'machines' in p, machines: p.machines }
  st.update((s) => {
    const q = (s.equipProfiles || []).find((x) => x && x.id === profileId)
    if (q) {
      q.equipment = next.equipment
      q.machines = next.machines
    }
  })
  const name = KIND_BY_ID[kind]?.label() ?? kind
  useUI.getState().toast(`${name}: not at ${p.name || 'My gym'}. Got it.`, {
    action: 'Undo',
    onAction: () =>
      useStore.getState().update((s) => {
        const q = (s.equipProfiles || []).find((x) => x && x.id === profileId)
        if (!q) return
        q.equipment = before.equipment
        if (before.had) q.machines = before.machines
        else delete q.machines
      }),
  })
  return true
}
