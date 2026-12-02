/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { BenchSetting, EquipProfile } from '../../lib/domain-types.ts'
import { activeGym, gymLabel, switchGym } from '../../lib/gym-inventory.ts'
import { fmtPlate } from '../../lib/format.ts'
import { inventoryFor, ownsPlates } from '../../lib/plates.ts'
import { BAR_TYPES, ownBarDefault } from '../../lib/bar.ts'
import { dumbbellsOf, ownsNoDumbbells } from '../../lib/dumbbells.ts'
import { benchKindOf, withBench, profileEquipment, ACC_V } from '../../lib/equipment.ts'
import { bandsOf } from '../../lib/bands.ts'
import { said } from '../../lib/a11y-name.ts'
import { MACHINE_EQ, machinesSummary } from '../../lib/machine-kinds.ts'
import {
  bandsSheet,
  equipmentProfileSheet,
  plateInventorySheet,
  dumbbellInventorySheet,
  barDefaultsSheet,
} from '../../components/sheets/solid-sheets-lazy.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { Section, Row, SelectRow, Switch } from '../../components/ui.solid.ts'

// Equipment profiles ("Home", "Gym", ...) — each an id/name/eq-list; the active one filters
// the Library, exercise picker, and flags routine entries that need something outside it
// (see lib/equipment.js). Purely local/synced state — no server changes needed.
// "9 equipment types · 14 machines": what a profile has, in one line (the machines, #923, in their own words).
function profileLine(p: EquipProfile) {
  const types = (p.equipment || []).filter((e) => !MACHINE_EQ.includes(e)).length
  return `${types} equipment types` + ' · ' + machinesSummary(p)
}

const EMPTY_PROFILES: EquipProfile[] = []

export default function EquipmentCard() {
  const update = useStore.getState().update

  const toast = useUI.getState().toast
  const profiles = useStore.select(({ S }) => S.equipProfiles ?? EMPTY_PROFILES)
  const activeId = useStore.select(({ S }) => S.activeEquipId)
  const filterOn = useStore.select(({ S }) => !!S.equipFilterOn)
  const bench = useStore.select(({ S }) => benchKindOf(S))
  const setBench = (kind: BenchSetting) =>
    update((s) => {
      const p = s.equipFilterOn ? (s.equipProfiles || []).find((x) => x.id === s.activeEquipId) : null
      if (p) {
        p.equipment = withBench(profileEquipment(p), kind)
        p.accV = ACC_V
      }
      // Kept as a value even when it is the default, so the change wins a sync like any setting.
      else s.bench = kind
    })
  // Each profile is a gym with its own plates, dumbbells, bars and stacks (#808, lib/gym-inventory.js);
  // the rows below edit the active one's, and switching here switches all of it.
  const gym = useStore.select(({ S }) => activeGym(S))
  const gymTitle = createMemo(() => {
    const active = gym()
    return active ? `Equipment at ${gymLabel(active)}` : 'Equipment'
  })
  const pickGym = (id: string) => {
    const g = profiles().find((p) => p.id === id)
    if (!g || id === activeId()) return
    update((s) => {
      switchGym(s, id)
    })
    toast(`Using ${gymLabel(g)} equipment`)
  }
  // Removing the active gym makes the next one active, with its own lists.
  const remove = (p: EquipProfile) =>
    confirmSheet({
      title: 'Delete profile?',
      message: `"${p.name}" and its equipment list will be removed.`,
      confirmText: 'Delete',
      danger: true,
      onConfirm: () =>
        update((s) => {
          const rest = (s.equipProfiles || []).filter((x) => x.id !== p.id)
          if (s.activeEquipId === p.id && rest[0]) switchGym(s, rest[0].id)
          s.equipProfiles = (s.equipProfiles || []).filter((x) => x.id !== p.id)
          if (s.activeEquipId === p.id) s.activeEquipId = null
          if (s.invGym === p.id) delete s.invGym
        }),
    })
  // The plates you own, per unit (lib/plates.js) — what the set rows' plate lines load from.
  const plateSummary = useStore.select(({ S }) =>
    ownsPlates(S)
      ? inventoryFor(S)
          .map((p) => fmtPlate(p.w) + '×' + p.n)
          .join(' · ') || 'None'
      : 'Standard set. Tap to count the pairs you own.',
  )
  // The dumbbells you own, per unit: what dumbbell lifts step and progress over.
  const dumbbellSummary = useStore.select(({ S }) => {
    const bells = dumbbellsOf(S)
    return ownsNoDumbbells(S)
      ? 'None, so dumbbell lifts stay hidden.'
      : bells.length
        ? bells.map(fmtPlate).join(' · ')
        : 'Any weight. Tap to list the ones you own.'
  })
  // Your bars: the types you set a weight for, in the profile unit.
  const barSummary = useStore.select(({ S }) => {
    const unit = S.unit === 'lb' ? 'lb' : 'kg'
    const ownBars = BAR_TYPES.filter((eq) => ownBarDefault(S, eq) !== null)
    return ownBars.length
      ? ownBars
          .map(
            (eq) =>
              eq.charAt(0).toLocaleUpperCase() + eq.slice(1) + ' ' + fmtPlate(ownBarDefault(S, eq) ?? 0) + ' ' + unit,
          )
          .join(' · ')
      : 'Standard bars. Tap if yours are lighter.'
  })
  const bandSummary = useStore.select(
    ({ S }) =>
      bandsOf(S)
        .map((b) => b.name)
        .join(' · ') || 'None yet. Add yours to log a set by its colour.',
  )
  return (
    <>
      <Show when={profiles().length > 0}>
        <Section
          title="Your gym"
          footer="Plates, dumbbells, bars and machine stacks are kept per gym. Switch gyms and all of it switches."
        >
          <SelectRow
            icon="house"
            iconTint="var(--blue)"
            title="Active gym"
            value={gym()?.id || ''}
            onChange={pickGym}
            options={[
              ...(gym() ? [] : [{ value: '', label: 'Pick a gym' }]),
              ...profiles().map((p) => ({ value: p.id, label: gymLabel(p) })),
            ]}
          />
        </Section>
      </Show>
      <Section
        title={gymTitle()}
        footer="Filters the exercise library and picker, and flags routine exercises that need something you don’t have in the active profile."
      >
        <Row
          icon="plate"
          iconTint="var(--orange)"
          title="Plates"
          subtitle={plateSummary()}
          accessory="chevron"
          onClick={() => plateInventorySheet()}
        />
        <Row
          icon="dumbbell"
          iconTint="var(--teal)"
          title="Dumbbells"
          subtitle={dumbbellSummary()}
          accessory="chevron"
          onClick={() => dumbbellInventorySheet()}
        />
        <Row
          icon="barbell"
          iconTint="var(--blue)"
          title="Your bars"
          subtitle={barSummary()}
          accessory="chevron"
          onClick={() => barDefaultsSheet()}
        />
        {/* Resistance bands (lib/bands.js, Reddit): your own, lightest first, picked per set. */}
        <Row
          icon="kettlebell"
          iconTint="var(--pink)"
          title="Resistance bands"
          accessory="chevron"
          onClick={() => bandsSheet()}
          subtitle={bandSummary()}
        />
        {/* Flat or adjustable (1.4.5): incline and decline work needs a bench that tilts. With a
        profile filtering, it is that gym's bench; without one, a switch of its own like the
        dumbbells' (lib/equipment.js benchKindOf). */}
        <SelectRow
          icon="bench"
          iconTint="var(--purple)"
          title="Bench"
          sheetTitle="Bench"
          value={bench()}
          onChange={setBench}
          options={[
            { value: 'adjustable', label: 'Adjustable', subtitle: 'Flat, incline and decline. Everything goes.' },
            {
              value: 'flat',
              label: 'Flat only',
              subtitle: 'No incline or decline work in the library or the Coach’s picks.',
            },
            {
              value: 'none',
              label: 'No bench',
              subtitle: 'Bench work stays out of the library until you get one.',
            },
          ]}
        />
        <Show when={profiles().length > 0}>
          <Row icon="kettlebell" iconTint="var(--acc)" title="Filter by equipment">
            <Switch
              checked={filterOn()}
              onChange={(v) =>
                update((s) => {
                  s.equipFilterOn = v
                })
              }
            />
          </Row>
        </Show>
        <For each={profiles()}>
          {(p) => (
            <Row
              icon="house"
              iconTint="var(--teal)"
              title={p.name}
              subtitle={profileLine(p)}
              accessory="chevron"
              onClick={() => equipmentProfileSheet(p)}
            >
              <button
                class="iconbtn"
                aria-label={`Delete ${said(p.name)}`}
                onClick={(ev) => {
                  ev.stopPropagation()
                  remove(p)
                }}
              >
                <Icon name="trash" />
              </button>
            </Row>
          )}
        </For>
        <Row
          icon="plus"
          iconTint="var(--acc)"
          title="Add equipment profile"
          accessory="chevron"
          onClick={() => equipmentProfileSheet(null)}
        />
      </Section>
      <Show when={!profiles().length}>
        <p class="sect-f">
          Train in more than one place? Add a profile for each gym and each keeps its own plates, dumbbells and bars.
        </p>
      </Show>
    </>
  )
}
