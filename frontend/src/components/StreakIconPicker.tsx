import { componentStyles } from './StreakIconPicker.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './StreakIconPicker.styles.ts'
import { useState, type ChangeEvent, type CSSProperties } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { choicesFor, keyFor, inkFor, iconChoice, pickValue, firstEmoji, EMOJI_IDEAS } from '../lib/streak-icons.ts'
import { StreakFlame, Freezes, FreezeGlyph } from './Streak.tsx'
import type { StreakIcon } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'
import { Button, Row } from './ui.tsx'

/* Settings → Look & Home → Icons → Streak flame / Streak freeze: pick one of openGym's icons or
   any emoji. It applies at once (and syncs, S.flameIcon / S.freezeIcon), the preview on top
   shows it with the tints worked out from its colour (lib/streak-icons.js), Reset puts the
   default back. */

/** Flame or freeze. */
type StreakKind = Parameters<typeof keyFor>[0]
/** Inline style with the CSS custom properties the cells read. */
type CssVars = CSSProperties & { [v: `--${string}`]: string }

const NAMES = (): Record<string, string> => ({
  flame: 'Flame',
  bolt: 'Bolt',
  starFill: 'Star',
  heart: 'Heart',
  rocket: 'Rocket',
  crown: 'Crown',
  trophy: 'Trophy',
  sun: 'Sun',
  dumbbell: 'Dumbbell',
  kettlebell: 'Kettlebell',
  snowflake: 'Snowflake',
  shield: 'Shield',
  cloud: 'Cloud',
  moon: 'Moon',
  hourglass: 'Hourglass',
  tree: 'Tree',
  gift: 'Gift',
})
const title = (kind: StreakKind) => (kind === 'freeze' ? 'Streak freeze' : 'Streak flame')

/** The small preview of a choice, for the Settings row's value. */
function StreakIconValue({ kind }: { kind: StreakKind }) {
  const own = iconChoice(
    useStore((s) => s.S),
    kind,
  )
  return (
    <span className={'sip-val' + (own ? ' is-own' : '')}>{kind === 'freeze' ? <FreezeGlyph /> : <StreakFlame />}</span>
  )
}

/** The two rows under Icons. */
export function StreakIconRows() {
  return (
    <>
      {(['flame', 'freeze'] as const).map((kind) => (
        <Row
          key={kind}
          icon={kind === 'freeze' ? 'snowflake' : 'flame'}
          iconTint={kind === 'freeze' ? 'var(--teal)' : 'var(--orange)'}
          title={title(kind)}
          value={<StreakIconValue kind={kind} />}
          accessory="chevron"
          onClick={() => useUI.getState().openSheet((close) => <StreakIconPicker kind={kind} close={close} />)}
        />
      ))}
    </>
  )
}

export interface StreakIconPickerProps {
  kind: StreakKind
  /** Closes the sheet it is in (unused: a pick applies at once). */
  close?: () => void
}

export function StreakIconPicker({ kind }: StreakIconPickerProps) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const own = iconChoice(S, kind)
  const [typed, setTyped] = useState(own?.k === 'emoji' ? own.v : '')
  const [bad, setBad] = useState(false)
  const key = keyFor(kind)
  const set = (pick: Pick<StreakIcon, 'k' | 'v'> | null) => {
    const v = pickValue(kind, pick)
    update((s) => {
      if (v) s[key] = v
      else delete s[key]
    })
  }
  const onType = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setTyped(raw)
    const em = firstEmoji(raw)
    setBad(!!raw.trim() && !em)
    if (em) set({ k: 'emoji', v: em })
  }
  const current = own ? own.k + ':' + own.v : 'def'
  const names = NAMES()
  return (
    <div className="sip">
      <h3>{title(kind)}</h3>
      {/* The preview: the streak line and a frozen week, tinted from the pick, in this theme. */}
      <div className={'sip-preview ' + stylex.props(styles.sipPreview).className} aria-hidden="true">
        <div className={'sip-p-line ' + stylex.props(componentStyles.sipPLine).className}>
          <StreakFlame />
          <b>{`${12} week streak`}</b>
          <Freezes n={2} />
        </div>
        <div className={'sip-p-week ' + stylex.props(componentStyles.sipPWeek).className}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="cal-d wk-frozen">
              <span>{i + 13}</span>
            </span>
          ))}
          <span className="cal-wk">
            <span className="wk-frz">
              <FreezeGlyph />
            </span>
          </span>
        </div>
      </div>
      <div className="small muted sip-cap">The colors around it follow your pick, in light and dark.</div>

      <div className="sip-h small muted">openGym icons</div>
      <div className="glyph-grid sip-grid" role="radiogroup" aria-label="openGym icons">
        {choicesFor(kind).map((ch) => {
          const on = ch.def ? current === 'def' : current === 'icon:' + ch.v
          const tint: CssVars = { '--sip-c': ch.c, '--sip-cl': inkFor(ch.c, 'light') }
          return (
            <button
              key={ch.v}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={names[ch.v] || 'Default'}
              className={'glyph-cell sip-cell' + (on ? ' on' : '')}
              style={tint}
              onClick={() => {
                setTyped('')
                setBad(false)
                set(ch.def ? null : { k: 'icon', v: ch.v })
              }}
            >
              {ch.def && kind === 'flame' ? <StreakFlame plain /> : <Icon name={ch.v} />}
            </button>
          )
        })}
      </div>

      <div className="sip-h small muted">Or any emoji</div>
      <div className={'sip-emoji ' + stylex.props(styles.sipEmoji).className}>
        {EMOJI_IDEAS[kind].map((e) => (
          <button
            key={e}
            type="button"
            className={'glyph-cell sip-cell sip-e' + (current === 'emoji:' + e ? ' on' : '')}
            aria-pressed={current === 'emoji:' + e}
            onClick={() => {
              setTyped(e)
              setBad(false)
              set({ k: 'emoji', v: e })
            }}
          >
            {e}
          </button>
        ))}
      </div>
      <input
        className="input sip-input"
        value={typed}
        onChange={onType}
        maxLength={24}
        inputMode="text"
        autoComplete="off"
        aria-label="Or any emoji"
        placeholder="Type or paste an emoji"
        aria-invalid={bad}
        aria-describedby={bad ? 'sip-bad' : undefined}
      />
      {bad && (
        <div id="sip-bad" className="small sip-bad" role="status">
          That one is not an emoji. Any emoji works, letters do not.
        </div>
      )}

      <div style={{ height: 14 }} />
      <Button
        icon="reset"
        disabled={!own}
        onClick={() => {
          setTyped('')
          setBad(false)
          set(null)
        }}
      >
        Reset to default
      </Button>
    </div>
  )
}
