/** @jsxImportSource @solidjs/web */
// Create or edit one equipment profile ("Home", "Gym", ...): a name plus a checklist of what you
// have, the machines one sheet deeper, and your own kit. (migration-plan.md, B3; was
// EquipmentProfileSheet.tsx. KitChips is still React, drawn through an island.)
import { createMemo, createSignal, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { ALL_EQUIPMENT, newProfile, profileEquipment, ACC_V, kitOf, knownKit } from '../../lib/equipment.ts'
import { MACHINE_EQ, profileMachines, machinesOf, machineFields, machinesSummary } from '../../lib/machine-kinds.ts'
import type { EquipProfile } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { machinePickerSheet } from '../MachinePicker.solid.tsx'
import Button from '../Button.solid.tsx'
import { TextField } from '../ui/fields.solid.tsx'
import { Row } from '../ui/list.solid.tsx'
import { KitChips } from './shared/react-sheet-parts.ts'
import { update } from './shared/store.ts'

const CHECKLIST = ALL_EQUIPMENT.filter((k) => !MACHINE_EQ.includes(k))

/** Writes the sheet's fields into a profile (`profile` = the one edited, else a new one). */
function saveProfile(
  profile: EquipProfile | null | undefined,
  name: string,
  checked: Set<string>,
  kinds: string[] | null,
  kit: string[],
) {
  update((s) => {
    s.equipProfiles = s.equipProfiles || []
    const fields: { equipment: string[]; machines?: string[] } = kinds
      ? machineFields([...checked], kinds)
      : { equipment: [...checked] }
    if (profile) {
      const p = s.equipProfiles.find((x) => x.id === profile.id)
      if (p) {
        p.name = name
        p.equipment = fields.equipment
        p.accV = ACC_V
        if (fields.machines) p.machines = fields.machines
        if (kit.length) p.kit = kit
        else delete p.kit
      }
    } else {
      const p = newProfile(name)
      p.equipment = fields.equipment
      if (kit.length) p.kit = kit
      if (fields.machines?.length) p.machines = fields.machines
      s.equipProfiles.push(p)
      if (!s.activeEquipId) s.activeEquipId = p.id
    }
  })
}

function EquipmentProfileSheet(props: { profile?: EquipProfile | null; close: () => void }) {
  const profile = props.profile
  let nameEl: HTMLInputElement | undefined
  const [checked, setChecked] = createSignal(new Set<string>(profile ? profileEquipment(profile) : []))
  // The machines (#923) are cards of their own, one sheet deeper: null until they are edited
  // there, so a profile saved without touching them keeps its machine fields exactly as they were.
  const [kinds, setKinds] = createSignal<string[] | null>(null)
  // Your own kit (#323, lib/equipment.ts): tags the catalogue has no word for.
  const [kit, setKit] = createSignal<string[]>(kitOf(profile))
  const known = knownKit(useStore.getState().S)
  const toggle = (k: string) =>
    setChecked((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })
  const draft = () => ({ equipment: [...checked()], machines: kinds() ?? profileMachines(profile) })
  const openMachines = () =>
    machinePickerSheet({
      gymName: (nameEl?.value || '').trim() || profile?.name || '',
      initial: kinds() ?? machinesOf(draft()),
      onDone: (picked) => setKinds(picked),
    })
  const save = () => {
    const name = (nameEl?.value || '').trim()
    if (!name) return
    saveProfile(profile, name, checked(), kinds(), kit())
    props.close()
  }
  const summary = createMemo(() => {
    const k = kinds()
    return k ? machinesSummary(machineFields([...checked()], k)) : machinesSummary(draft())
  })
  return (
    <>
      <h3>{profile ? 'Edit profile' : 'New equipment profile'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Name it after where you train (like "Home" or "Gym"), then tick what you’ve got there.
      </div>
      <TextField ref={(el) => (nameEl = el)} value={profile?.name || ''} placeholder="Profile name" maxlength={40} />
      <div style={{ height: '12px' }} />
      <div class="chips">
        <For each={CHECKLIST}>
          {(k) => (
            <button class={['chip', { on: checked().has(k) }]} onClick={() => toggle(k)}>
              {k}
            </button>
          )}
        </For>
      </div>
      <div class="sect-b" style={{ 'margin-top': '14px' }}>
        <Row
          icon="machine"
          iconTint="var(--indigo)"
          title="Machines"
          subtitle={summary()}
          accessory="chevron"
          onClick={openMachines}
        />
      </div>
      <h4 class="sec" style={{ 'margin-top': '16px' }}>
        Your own kit
      </h4>
      <ReactIsland
        component={KitChips}
        props={{
          value: kit(),
          onChange: (v: string[]) => setKit(v),
          known,
          label: 'Things the list has no word for. Your own exercises that need them show only here.',
        }}
      />
      <div class="dim small" style={{ 'margin-top': '10px' }}>
        Body-weight exercises are always available, unless they need a pull-up bar or a bench.
      </div>
      <Show when={!profile}>
        <div class="dim small" style={{ 'margin-top': '6px' }}>
          It starts with the plates, dumbbells and bars you have set now. Change them once it’s the active gym.
        </div>
      </Show>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={save}>
        Save
      </Button>
    </>
  )
}

export const equipmentProfileSheet = (profile?: EquipProfile | null) =>
  openSolidSheet((close) => <EquipmentProfileSheet profile={profile} close={close} />)
