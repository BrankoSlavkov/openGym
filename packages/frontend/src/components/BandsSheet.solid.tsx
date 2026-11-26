/** @jsxImportSource @solidjs/web */
// The resistance band editor (Settings → Equipment → Resistance bands; lib/bands.ts): your bands,
// lightest first. Order is what "a heavier band" means to progression. (migration-plan.md, B3; was
// BandsSheet in Bands.tsx, where the React BandChips stay for the workout screens.)
import { createMemo, createSignal, For, Show, omit } from 'solid-js'
import type { ComponentProps } from '@solidjs/web'
import { useStore } from '../store/useStore.ts'
import type { Band } from '../lib/domain-types.ts'
import { fmtNum } from '../lib/format.ts'
import {
  bandsOf,
  cleanBands,
  starterBands,
  newBandId,
  bandLabel,
  BAND_COLORS,
  BAND_NAME_MAX,
  BAND_LEVEL_MAX,
  MAX_BANDS,
} from '../lib/bands.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './Bands.styles.ts'
import Button from './Button.solid.tsx'
import Icon from './Icon.solid.tsx'
import NumberField from './ui/NumberField.solid.tsx'
import { TextField } from './ui/fields.solid.tsx'
import { update } from './sheets/shared/store.ts'

const KG_PER_LB = 0.45359237

/**
 * A text field that keeps what is typed while typing. Every keystroke saves, and saving trims
 * (cleanBand), so a space vanished the moment it was typed ("Level 3" came out "Level3") and an
 * emptied name snapped back to the old one (night QA 146). The draft shows until the field is left.
 */
function DraftField(
  props: Omit<ComponentProps<'input'>, 'value' | 'onInput' | 'onBlur' | 'class'> & {
    value: string
    onSave: (value: string) => void
  },
) {
  const rest = omit(props, 'value', 'onSave')
  const [draft, setDraft] = createSignal<string | null>(null)
  return (
    <TextField
      class="input"
      {...rest}
      value={draft() ?? props.value}
      onInput={(e) => {
        setDraft(e.currentTarget.value)
        props.onSave(e.currentTarget.value)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

function BandsSheet(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const unit = createMemo(() => S().unit)
  const lb = () => unit() === 'lb'
  const bands = createMemo(() => bandsOf(S()))
  const [editing, setEditing] = createSignal<string | null>(null)
  const save = (list: Band[]) =>
    update((s) => {
      s.bands = cleanBands(list)
    })
  const move = (i: number, d: number) => {
    const list = bands()
    const j = i + d
    const a = list[i]
    const b = list[j]
    if (j < 0 || j >= list.length || !a || !b) return
    const next = list.slice()
    next[i] = b
    next[j] = a
    save(next)
  }
  const patch = (id: string, p: Partial<Band>) => save(bands().map((b) => (b.id === id ? { ...b, ...p } : b)))
  const add = () => {
    const list = bands()
    const id = newBandId(list)
    save([...list, { id, name: `Band ${list.length + 1}`, color: BAND_COLORS[list.length % BAND_COLORS.length] }])
    setEditing(id)
  }
  // Resistance is stored in kg like every weight; shown and typed in the profile's unit.
  const shown = (kg: number | undefined) => (kg && kg > 0 ? Math.round((lb() ? kg / KG_PER_LB : kg) * 10) / 10 : null)
  const stored = (v: number) => (Number(v) > 0 ? (lb() ? Number(v) * KG_PER_LB : Number(v)) : undefined)
  return (
    <>
      <h3>Resistance bands</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        Lightest at the top. Tap a band under a set to say you used it, two at once if you doubled up. When every set
        hits the top of its reps, the next session hands you the next band.
      </div>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        No colours on yours? Name them by level instead, like “Level 3”, and keep the grey.
      </div>
      <Show when={bands().length > 0}>
        <div class="list menu-list bandlist" style={{ 'margin-bottom': '12px' }}>
          {/* Keyed by id: every save cleans the list into new objects, and a row must outlive a keystroke. */}
          <For each={bands()} keyed={(b: Band) => b.id}>
            {(b, i) => (
              <div {...sx('bandrow', styles.bandrow)}>
                <button
                  type="button"
                  {...sx('bandrow-main', styles.bandrowMain)}
                  aria-expanded={editing() === b().id ? 'true' : 'false'}
                  onClick={() => setEditing(editing() === b().id ? null : b().id)}
                >
                  <span class="banddot big" style={{ '--band': b().color }} aria-hidden="true" />
                  <span {...sx('bandrow-name', styles.bandrowName)}>{bandLabel(b())}</span>
                  <span class="dim small">
                    {(b().kg ?? 0) > 0 ? `${fmtNum(shown(b().kg) ?? 0)} ${String(unit())}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  class="iconbtn"
                  aria-label={`Move ${b().name} up`}
                  disabled={i() === 0}
                  onClick={() => move(i(), -1)}
                >
                  <Icon name="chevronUp" />
                </button>
                <button
                  type="button"
                  class="iconbtn"
                  aria-label={`Move ${b().name} down`}
                  disabled={i() === bands().length - 1}
                  onClick={() => move(i(), 1)}
                >
                  <Icon name="chevronDown" />
                </button>
                <Show when={editing() === b().id}>
                  <div {...sx('bandedit', styles.bandedit)}>
                    <DraftField
                      value={b().name}
                      maxlength={BAND_NAME_MAX}
                      aria-label="Name"
                      onSave={(v) => {
                        if (v.trim()) patch(b().id, { name: v })
                      }}
                    />
                    <DraftField
                      value={b().level || ''}
                      maxlength={BAND_LEVEL_MAX}
                      aria-label="Level or strength (optional)"
                      placeholder="Level or strength (optional), like “Heavy”"
                      onSave={(v) => patch(b().id, { level: v })}
                    />
                    <div {...sx('bandswatches', styles.bandswatches)} role="radiogroup" aria-label="Colour">
                      <For each={BAND_COLORS}>
                        {(c) => (
                          <button
                            type="button"
                            role="radio"
                            aria-checked={b().color === c ? 'true' : 'false'}
                            aria-label={c}
                            class={['bandswatch', { on: b().color === c }]}
                            style={{ '--band': c }}
                            onClick={() => patch(b().id, { color: c })}
                          />
                        )}
                      </For>
                    </div>
                    <NumberField
                      class="input"
                      decimal
                      value={shown(b().kg) ?? ''}
                      placeholder={`Resistance (${unit()}, optional)`}
                      aria-label={`Resistance (${unit()}, optional)`}
                      onChange={(v) => patch(b().id, { kg: stored(v) })}
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      icon="trash"
                      onClick={() => {
                        save(bands().filter((x) => x.id !== b().id))
                        setEditing(null)
                      }}
                    >
                      {`Remove ${b().name}`}
                    </Button>
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </Show>
      <Show when={!bands().length}>
        <Button onClick={() => save(starterBands())} style={{ 'margin-bottom': '8px' }}>
          Start with the usual five
        </Button>
      </Show>
      <Show when={bands().length < MAX_BANDS}>
        <Button icon="plus" onClick={add} style={{ 'margin-bottom': '8px' }}>
          Add a band
        </Button>
      </Show>
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const bandsSheet = () => openSolidSheet((close) => <BandsSheet close={close} />)
