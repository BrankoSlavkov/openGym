/** @jsxImportSource @solidjs/web */
// The dumbbells you own, for the profile's unit (Settings → Equipment → Dumbbells, issue #376):
// a list of single bells, kept per unit like the plates (lib/dumbbells.ts). With one, progression,
// deloads, warm-ups, drops and the stepper of every dumbbell lift land on these; an empty list
// puts them back on the increment. Tapping a weight takes it off, the field adds one, and the
// quick fill writes the usual rack for the unit to edit from. Every change is stamped.
// (migration-plan.md, B3; was DumbbellInventorySheet.tsx.)
import { createMemo, createSignal, For, Show } from 'solid-js'
import { fmtPlate } from '../../lib/format.ts'
import { dumbbellsOf, withDumbbells, ownsNoDumbbells, withNoDumbbells, presetWeights } from '../../lib/dumbbells.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import NumberField from '../ui/NumberField.solid.tsx'
import Toggle from '../ui/Switch.solid.tsx'
import { Row } from '../ui/list.solid.tsx'
import WeightListPaste from './config/WeightListPaste.solid.tsx'
import { typedWeight } from './config/weight-list-core.ts'
import GymOfList from './shared/GymOfList.solid.tsx'
import ListUnitSwitch, { createListUnit } from './shared/list-unit.solid.tsx'
import { update } from './shared/store.ts'

function DumbbellInventorySheet(props: { close: () => void }) {
  const units = createListUnit()
  const unit = units.unit
  const list = createMemo(() => dumbbellsOf(units.st()))
  const none = createMemo(() => ownsNoDumbbells(units.st()))
  const preset = createMemo(() => presetWeights(unit()))
  const [draft, setDraft] = createSignal<number | null>(null)
  const save = (ws: number[]) =>
    update((s) => {
      s.dumbbells = withDumbbells({ unit: unit(), dumbbells: s.dumbbells }, ws)
    })
  const setNone = (on: boolean) =>
    update((s) => {
      s.dumbbells = withNoDumbbells(s, on)
    })
  const add = () => {
    const w = typedWeight(draft())
    if (!w) return
    save([...list(), w])
    setDraft(null)
  }
  const fillLabel = () => {
    const p = preset()
    return `Fill in ${fmtPlate(p[0] ?? 0)} to ${fmtPlate(p.at(-1) ?? 0)} ${unit()}, every ${fmtPlate((p[1] ?? 0) - (p[0] ?? 0))}`
  }
  return (
    <>
      <h3>Dumbbells</h3>
      <GymOfList kind="dumbbells" />
      <ListUnitSwitch list={units} />
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        The weights you own, one bell each. Progression, deloads, warm-ups and the + and − buttons of dumbbell lifts
        land only on these.
      </div>
      {/* An empty list means "any weight", not "none", so owning none is its own switch (Discord,
        deamondo). On, the list has nothing to say and steps aside; it is kept for the day you buy a pair. */}
      <div class="list menu-list" style={{ 'margin-bottom': '12px' }}>
        <Row
          icon="dumbbell"
          title="I own no dumbbells"
          subtitle="Dumbbell lifts stay out of the library, the picker and the Coach’s plans."
        >
          <Toggle checked={none()} onChange={setNone} />
        </Row>
      </div>
      <Show when={!none()}>
        <Show
          when={list().length > 0}
          fallback={
            <div class="small dim" style={{ 'margin-bottom': '12px' }}>
              No list yet, so dumbbell lifts step by their increment as usual.
            </div>
          }
        >
          <div
            class="chips"
            style={{ 'flex-wrap': 'wrap', overflow: 'visible', 'touch-action': 'auto', 'margin-bottom': '12px' }}
          >
            <For each={list()}>
              {(w) => (
                <button
                  class="chip on nocap"
                  aria-label={`Remove ${fmtPlate(w) + ' ' + unit()}`}
                  onClick={() => save(list().filter((x) => x !== w))}
                >
                  {fmtPlate(w)} <Icon name="xmark" />
                </button>
              )}
            </For>
          </div>
        </Show>
        <div class="row" style={{ gap: '8px', 'margin-bottom': '12px' }}>
          <NumberField
            class="input"
            decimal
            value={draft() ?? ''}
            onChange={(v) => setDraft(v)}
            aria-label={`Weight (${unit()})`}
            placeholder={`Weight (${unit()})`}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add()
            }}
          />
          <Button icon="plus" onClick={add} style={{ flex: '0 0 auto', width: 'auto' }}>
            Add
          </Button>
        </div>
        <WeightListPaste unit={unit()} onAdd={(ws) => save([...list(), ...ws])} />
        <Button onClick={() => save(preset())} style={{ 'margin-bottom': '8px' }}>
          {fillLabel()}
        </Button>
        <Show when={list().length > 0}>
          <Button variant="danger" onClick={() => save([])} style={{ 'margin-bottom': '8px' }}>
            Clear the list
          </Button>
        </Show>
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const dumbbellInventorySheet = () => openSolidSheet((close) => <DumbbellInventorySheet close={close} />)
