/** @jsxImportSource @solidjs/web */
// Settings → Modules (v1.4.4), in Solid (migration-plan.md, C5; was Modules.tsx): whole feature areas
// on and off (lib/modules.ts has the rules). The React Settings draws it through a SolidIsland
// (settings-solid-pages.solid.tsx) until Settings is Solid (D).
//
// A preset row on top (Just training, Training and body, Everything, or Custom once the switches
// below make a mix of their own), then one row per module in three groups, each with its switch.
// Off hides; it never deletes. A module that is connected to something (scheduled Coach
// reviews) says what pauses and asks once before it goes off.
import { createMemo, For } from 'solid-js'
import type { ModuleChoices, ModuleId, ModuleState, PresetId } from '../lib/modules.ts'
import { useStore } from '../store/useStore.ts'
import { libraryOn } from '../lib/shared-library.ts'
import {
  MODULES,
  GROUPS,
  PRESETS,
  isOn,
  presetOf,
  presetModules,
  applyPreset,
  setModule,
  turnedOff,
} from '../lib/modules.ts'
import { moduleCopy, groupCopy, presetCopy } from '../lib/modules-copy.ts'
import { confirmSheet } from '../components/sheets/ConfirmSheet.solid.tsx'
import { Section, Row, SelectRow, Switch } from '../components/ui.solid.ts'
import { connectionNotes, connectionsOf } from './modules/connection-notes.ts'

const update = (apply: (state: ModuleState) => void) => useStore.getState().update(apply)

// Applies a change, after one question when it pauses something that is connected.
function change(next: ModuleChoices, title: string, apply: (state: ModuleState) => void) {
  const S = useStore.getState().S
  const notes = connectionNotes(turnedOff(S, next), connectionsOf(S))
  if (!notes.length) {
    update(apply)
    return
  }
  confirmSheet({
    title,
    message: <For each={notes}>{(n, i) => <p style={{ margin: i() ? '8px 0 0' : '0' }}>{n}</p>}</For>,
    confirmText: 'Switch off',
    onConfirm: () => update(apply),
  })
}

export default function ModulesPage() {
  const S = useStore.select((s) => s.S)
  const preset = createMemo(() => presetOf(S()))
  const mc = moduleCopy(),
    gc = groupCopy(),
    pc = presetCopy()

  const pickPreset = (id: PresetId | 'custom') => {
    if (id === 'custom' || id === preset()) return
    const next = presetModules(id)
    if (!next) return
    const off = turnedOff(useStore.getState().S, next)
    change(next, off.length === 1 && off[0] ? `Switch off ${mc[off[0]][0]}?` : 'Switch these off?', (s) =>
      applyPreset(s, id),
    )
  }
  const flip = (id: ModuleId, on: boolean) => {
    if (on) {
      update((s) => setModule(s, id, true))
      return
    }
    change({ [id]: false }, `Switch off ${mc[id][0]}?`, (s) => setModule(s, id, false))
  }

  const options = [
    ...PRESETS.map((p) => ({ value: p.id, label: pc[p.id][0], subtitle: pc[p.id][1] })),
    { value: 'custom' as const, label: 'Custom', subtitle: 'Your own mix. Flip the switches below.' },
  ]
  // Community only where the server has a library (LIBRARY=on): elsewhere it would switch nothing.
  const libOn = useStore.select((st) => libraryOn(st.config, st.user))
  const shown = createMemo(() => MODULES.filter((m) => m.id !== 'community' || libOn()))
  return (
    <div class="modules">
      <p class="sect-f modules-intro">
        Switch off what you don’t use. Nothing gets deleted: switch it back on and it’s all still there.
      </p>
      <Section
        footer={
          preset() === 'custom'
            ? `${shown().filter((m) => isOn(S(), m.id)).length} of ${shown().length} modules on.`
            : null
        }
      >
        <SelectRow
          icon="slider"
          iconTint="var(--blue)"
          title="Start from"
          sheetTitle="Modules"
          value={preset()}
          onChange={pickPreset}
          options={options}
        />
      </Section>
      <For each={GROUPS}>
        {(g, gi) => (
          <Section
            title={gc[g.id]}
            footer={
              gi() === GROUPS.length - 1
                ? 'Logging, plans, history, the exercise library and the basic stats are always on.'
                : null
            }
          >
            <For each={shown().filter((m) => m.group === g.id)}>
              {(m) => (
                <Row
                  icon={m.icon}
                  iconTint={m.tint}
                  title={mc[m.id][0]}
                  subtitle={mc[m.id][1]}
                  class="module-row"
                  tour={'module-' + m.id}
                >
                  <Switch aria-label={mc[m.id][0]} checked={isOn(S(), m.id)} onChange={(v) => flip(m.id, v)} />
                </Row>
              )}
            </For>
          </Section>
        )}
      </For>
    </div>
  )
}
