/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { styles } from '../Measurements.styles.ts'
import { useStore } from '../../store/useStore.ts'
import {
  lengthUnitOf,
  MEASUREMENT_FIELDS,
  CUSTOM_MEASUREMENT_UNITS,
  customMeasurementUnits,
  measurementUnit,
  pairKeys,
} from '../../lib/measurements.ts'
import type { CustomMeasurement, CustomMeasurementUnit, LengthUnit, MeasurementKey } from '../../lib/domain-types.ts'
import { uid } from '../../lib/format.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Button, Section, SelectRow, Switch, TextField } from '../../components/ui.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { sameMeasurementState, toast, unitOptions, update } from './measurement-view.ts'

function RenameField(props: { name: string; onRename: (value: string) => void }) {
  let input: HTMLInputElement | undefined
  onSettled(() => {
    input?.focus()
  })
  return (
    <span class="lrow-m">
      <TextField
        ref={(el) => {
          input = el
          el.value = untrack(() => props.name)
        }}
        maxlength={60}
        aria-label={`Rename “${props.name}”`}
        onBlur={(e) => props.onRename(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            e.currentTarget.value = props.name
            e.currentTarget.blur()
          }
        }}
      />
    </span>
  )
}

function ManageMeasurements(props: { close: () => void }) {
  const S = useStore.select((s) => s.S, sameMeasurementState)
  const [name, setName] = createSignal('')
  // A new field's unit: what was picked here, else the lengths' own (#932: it used to start at
  // the weight unit's and forget a pick on every reopen, which read as the unit not sticking).
  const [unitPick, setUnit] = createSignal<CustomMeasurementUnit | null>(null)
  const lengths = createMemo(() => lengthUnitOf(S()))
  const unit = () => unitPick() ?? lengths()
  const setLengths = (value: LengthUnit) =>
    update((state) => {
      state.measureUnit = value
    })
  const removeCustom = (field: CustomMeasurement) =>
    confirmSheet({
      title: `Delete “${field.name}”?`,
      message: 'Removes the field and every reading logged in it. The other measurements stay.',
      confirmText: 'Delete',
      danger: true,
      onConfirm: () =>
        update((state) => {
          state.customMeasurements = state.customMeasurements.filter((c) => c.id !== field.id)
          for (const e of state.measurements)
            if (Array.isArray(e.other)) e.other = e.other.filter((o) => o.id !== field.id)
        }),
    })
  const groups = [...new Set(MEASUREMENT_FIELDS.map((f) => f.group))]
  const toggleBuiltin = (key: MeasurementKey, on: boolean) =>
    update((state) => {
      const set = new Set(state.measurementEnabled || [])
      if (on) set.add(key)
      else set.delete(key)
      state.measurementEnabled = [...set]
    })
  const toggleCustom = (id: string, on: boolean) =>
    update((state) => {
      const item = state.customMeasurements.find((c) => c.id === id)
      if (item) item.enabled = on
    })
  const setCustomUnit = (id: string, value: string) =>
    update((state) => {
      const item = state.customMeasurements.find((c) => c.id === id)
      if (!item) return
      const allowed = customMeasurementUnits(item, state.measurements).find((unit) => unit === value)
      if (allowed) item.unit = allowed
    })
  // A custom field's name (#1009): its readings hang on its id, so a new name keeps every one of
  // them. Empty or taken leaves it as it was.
  const [renaming, setRenaming] = createSignal<string | null>(null)
  const nameTaken = (clean: string, id: string | null) =>
    S().customMeasurements.some((c) => c.id !== id && c.name.toLowerCase() === clean.toLowerCase()) ||
    MEASUREMENT_FIELDS.some((f) => f.label.toLowerCase() === clean.toLowerCase())
  const rename = (field: CustomMeasurement, value: string) => {
    setRenaming(null)
    const clean = String(value || '')
      .trim()
      .slice(0, 60)
    if (!clean || clean === field.name) return
    if (nameTaken(clean, field.id)) {
      toast('A custom measurement with that name already exists.')
      return
    }
    update((state) => {
      const item = state.customMeasurements.find((c) => c.id === field.id)
      if (item) item.name = clean
    })
  }
  const add = () => {
    const clean = name().trim()
    if (!clean) return
    if (nameTaken(clean, null)) {
      toast('A custom measurement with that name already exists.')
      return
    }
    update((state) => {
      state.customMeasurements.push({ id: uid(), name: clean.slice(0, 60), enabled: true, unit: unit() })
    })
    setName('')
  }
  return (
    <>
      <h3>Choose measurements</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Keep the logging form focused on the measurements you actually track.
      </div>
      {/* Lengths in cm or inches, whatever the weight unit (#932). Stored in cm, so a switch only
        changes how they read. */}
      <div class="sect-b" style={{ 'margin-bottom': '18px' }}>
        <SelectRow
          icon="ruler"
          iconTint="var(--teal)"
          title="Lengths in"
          value={lengths()}
          onChange={setLengths}
          options={unitOptions(['cm', 'in'])}
        />
      </div>
      <For each={groups}>
        {(group) => (
          <Section title={group} class={sx('measure-options', styles.measureOptions).class}>
            {/* A pair is one switch for all of its keys: blood pressure and the pulse beside it (#313). */}
            <Show when={group === 'Health'}>
              <div class="lrow">
                <span class="lrow-m">
                  <span class="lrow-t">Blood pressure and pulse</span>
                  <span class="lrow-s">Systolic over diastolic in mmHg, pulse in bpm</span>
                </span>
                <Switch
                  checked={pairKeys('bp').every((k) => (S().measurementEnabled || []).includes(k))}
                  onChange={(on) =>
                    update((state) => {
                      const set = new Set(state.measurementEnabled || [])
                      for (const k of pairKeys('bp')) {
                        if (on) set.add(k)
                        else set.delete(k)
                      }
                      state.measurementEnabled = [...set]
                    })
                  }
                />
              </div>
            </Show>
            <For each={MEASUREMENT_FIELDS.filter((f) => f.group === group && !f.pair)}>
              {(field) => (
                <div class="lrow">
                  <span class="lrow-m">
                    <span class="lrow-t">{field.label}</span>
                  </span>
                  <Switch
                    checked={(S().measurementEnabled || []).includes(field.key)}
                    onChange={(on) => toggleBuiltin(field.key, on)}
                  />
                </div>
              )}
            </For>
            <Show when={group === 'Other'}>
              <For each={S().customMeasurements} keyed={(f) => f.id}>
                {(field) => (
                  <div>
                    <div class="lrow">
                      <Show
                        when={renaming() === field().id}
                        fallback={
                          <span class="lrow-m">
                            <span class="lrow-t">{field().name}</span>
                            <span class="lrow-s">Custom</span>
                          </span>
                        }
                      >
                        <RenameField name={field().name} onRename={(value) => rename(field(), value)} />
                      </Show>
                      <Show when={renaming() !== field().id}>
                        <button
                          type="button"
                          class="iconbtn"
                          aria-label={`Rename “${field().name}”`}
                          onClick={() => setRenaming(field().id)}
                        >
                          <Icon name="pencil" />
                        </button>
                      </Show>
                      <button
                        type="button"
                        class="iconbtn"
                        aria-label={`Remove “${field().name}”`}
                        onClick={() => removeCustom(field())}
                      >
                        <Icon name="trash" />
                      </button>
                      <Switch checked={field().enabled !== false} onChange={(on) => toggleCustom(field().id, on)} />
                    </div>
                    <SelectRow
                      title="Measurement unit"
                      value={measurementUnit(lengths(), field())}
                      options={unitOptions(customMeasurementUnits(field(), S().measurements))}
                      onChange={(value) => setCustomUnit(field().id, value)}
                    />
                  </div>
                )}
              </For>
            </Show>
          </Section>
        )}
      </For>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Logged values keep their type. Add a new measurement to use a different type.
      </div>
      <h4 class="sec">Custom measurement</h4>
      <div class="sect-b">
        <SelectRow
          title="Measurement unit"
          value={unit()}
          onChange={setUnit}
          options={unitOptions(CUSTOM_MEASUREMENT_UNITS)}
        />
      </div>
      <div class="row" style={{ gap: '8px', 'align-items': 'stretch' }}>
        <TextField
          value={name()}
          maxlength={60}
          placeholder="Custom measurement"
          onInput={(e) => setName(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add()
          }}
        />
        <Button icon="plus" onClick={add} disabled={!name().trim()}>
          Add
        </Button>
      </div>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export function manageMeasurementsSheet() {
  return openSolidSheet((close) => <ManageMeasurements close={close} />)
}
