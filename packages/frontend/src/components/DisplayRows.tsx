// Settings → Look & Home: Motion and Text size (lib/display-prefs.ts), this device only.
import * as stylex from '@stylexjs/stylex'
import { styles } from './DisplayRows.styles.ts'
import { useState } from 'react'
import { readDisplay, applyDisplay } from '../lib/display-prefs.ts'
import type { TextSize } from '../lib/display-prefs.ts'
import { useUI } from '../store/useUI.ts'
import Icon from './Icon.tsx'
import { Button, Row, Segmented } from './ui.tsx'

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
function TextSizeSheet({
  value,
  onChange,
  close,
}: {
  value: TextSize
  onChange: (value: TextSize) => void
  close: () => void
}) {
  const [cur, setCur] = useState(value)
  const opts = textSizeOptions()
  const pick = (v: TextSize) => {
    setCur(v)
    onChange(v)
  }
  return (
    <>
      <h3>Text size</h3>
      <div className={'tsz-preview ' + stylex.props(styles.tszPreview).className} aria-live="polite" data-text-preview>
        <div className={'tsz-p-t ' + stylex.props(styles.tszPT).className}>Heavy squats, then pizza.</div>
        <div className={'tsz-p-s ' + stylex.props(styles.tszPS).className}>{`Set ${2} of ${4}`} · 80 kg × 8</div>
        <div className={'tsz-p-f ' + stylex.props(styles.tszPF).className}>This is how the app reads now.</div>
      </div>
      <div className="sect-b" role="radiogroup" aria-label="Text size">
        {opts.map((o) => (
          <button
            key={o.value}
            role="radio"
            aria-checked={o.value === cur}
            className="lrow tap"
            onClick={() => pick(o.value)}
          >
            <span className="lrow-m">
              <span className="lrow-t">{o.label}</span>
              {o.subtitle && <span className="lrow-s">{o.subtitle}</span>}
            </span>
            {o.value === cur && <Icon name="check" className="lrow-k" />}
          </button>
        ))}
      </div>
      <div style={{ height: 12 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
      <div style={{ height: 8 }} />
    </>
  )
}

export default function DisplayRows() {
  const [d, setD] = useState(readDisplay)
  const set = (patch: Partial<ReturnType<typeof readDisplay>>) =>
    setD((prev) => applyDisplay({ ...prev, ...patch }, { save: true }))
  const cur = textSizeOptions().find((o) => o.value === d.text)
  const openText = () =>
    useUI
      .getState()
      .openSheet((close: () => void) => (
        <TextSizeSheet value={d.text} onChange={(v) => set({ text: v })} close={close} />
      ))
  return (
    <>
      <Row
        icon="sparkles"
        iconTint="var(--teal)"
        title="Motion"
        subtitle="Less: no sliding, bouncing or snow. Things just appear."
      >
        <Segmented
          className="seg-inline"
          options={[
            { value: 'system', label: 'Like the phone' },
            { value: 'less', label: 'Less' },
          ]}
          value={d.motion}
          onChange={(v) => set({ motion: v })}
        />
      </Row>
      <Row
        icon="note"
        iconTint="var(--blue)"
        title="Text size"
        value={cur?.label}
        accessory="chevron"
        onClick={openText}
      />
    </>
  )
}
