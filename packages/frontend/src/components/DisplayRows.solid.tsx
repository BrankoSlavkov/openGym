/** @jsxImportSource @solidjs/web */
import { sx } from '../solid/sx.ts'
// Settings → Look & Home: Motion and Text size (lib/display-prefs.ts), this device only.
import { styles } from './DisplayRows.styles.ts'
import { createSignal, For, Show, untrack } from 'solid-js'
import { readDisplay, applyDisplay } from '../lib/display-prefs.ts'
import type { TextSize } from '../lib/display-prefs.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import Icon from './Icon.solid.tsx'
import { Button, Row, Segmented } from './ui.solid.ts'

const TEXT_ORDER = ['smallest', 'small', 'default', 'large', 'larger', 'largest'] as const

function textSizeOptions() {
  const labels: Record<TextSize, string> = {
    smallest: 'Smallest',
    small: 'Small',
    default: 'Default',
    large: 'Large',
    larger: 'Larger',
    largest: 'Largest',
  }
  const subs: Partial<Record<TextSize, string | null>> = {
    larger: 'For reading mid-set without your glasses.',
    largest: 'Big enough to read from the bench.',
  }
  return TEXT_ORDER.map((value) => ({ value, label: labels[value], subtitle: subs[value] || null }))
}

/**
 * The text size picker: a tap applies at once and the sheet stays open, so the preview on top
 * (and the sheet, and the app behind it) already shows the size before you leave. Done closes.
 */
function TextSizeSheet(props: { value: TextSize; onChange: (value: TextSize) => void; close: () => void }) {
  const [cur, setCur] = createSignal(untrack(() => props.value))
  const pick = (v: TextSize) => {
    setCur(v)
    props.onChange(v)
  }
  return (
    <>
      <h3>Text size</h3>
      <div {...sx('tsz-preview', styles.tszPreview)} aria-live="polite" data-text-preview>
        <div {...sx('tsz-p-t', styles.tszPT)}>Heavy squats, then pizza.</div>
        <div {...sx('tsz-p-s', styles.tszPS)}>{`Set ${2} of ${4}`} · 80 kg × 8</div>
        <div {...sx('tsz-p-f', styles.tszPF)}>This is how the app reads now.</div>
      </div>
      <div class="sect-b" role="radiogroup" aria-label="Text size">
        <For each={TEXT_OPTIONS}>
          {(o) => (
            <button
              role="radio"
              aria-checked={o.value === cur() ? 'true' : 'false'}
              class="lrow tap"
              onClick={() => pick(o.value)}
            >
              <span class="lrow-m">
                <span class="lrow-t">{o.label}</span>
                <Show when={o.subtitle}>
                  <span class="lrow-s">{o.subtitle}</span>
                </Show>
              </span>
              <Show when={o.value === cur()}>
                <Icon name="check" class="lrow-k" />
              </Show>
            </button>
          )}
        </For>
      </div>
      <div style={{ height: '12px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
      <div style={{ height: '8px' }} />
    </>
  )
}

const TEXT_OPTIONS = textSizeOptions()

export default function DisplayRows() {
  const [d, setD] = createSignal(readDisplay())
  const set = (patch: Partial<ReturnType<typeof readDisplay>>) =>
    setD((prev) => applyDisplay({ ...prev, ...patch }, { save: true }))
  const cur = () => TEXT_OPTIONS.find((o) => o.value === d().text)
  const openText = () => {
    const value = d().text
    openSolidSheet((close) => <TextSizeSheet value={value} onChange={(v) => set({ text: v })} close={close} />)
  }
  return (
    <>
      <Row
        icon="sparkles"
        iconTint="var(--teal)"
        title="Motion"
        subtitle="Less: no sliding, bouncing or snow. Things just appear."
      >
        <Segmented
          class="seg-inline"
          options={[
            { value: 'system', label: 'Like the phone' },
            { value: 'less', label: 'Less' },
          ]}
          value={d().motion}
          onChange={(v) => set({ motion: v })}
        />
      </Row>
      <Row
        icon="note"
        iconTint="var(--blue)"
        title="Text size"
        value={cur()?.label}
        accessory="chevron"
        onClick={openText}
      />
    </>
  )
}
