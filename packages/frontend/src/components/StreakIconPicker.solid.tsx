/** @jsxImportSource @solidjs/web */
import { sx } from '../solid/sx.ts'
import { componentStyles } from './StreakIconPicker.styles.ts'
import { styles } from './StreakIconPicker.styles.ts'
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { ReactIsland } from '../solid/ReactIsland.solid.tsx'
import { useStore } from '../store/useStore.ts'
import { choicesFor, keyFor, inkFor, iconChoice, pickValue, firstEmoji, EMOJI_IDEAS } from '../lib/streak-icons.ts'
import { StreakFlame, Freezes, FreezeGlyph } from '../shell/react-parts.ts'
import { sameChoice, streakIconTitle, type StreakKind } from './streak-icon-picker.ts'
import type { StreakIcon } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'
import { Button } from './ui.solid.ts'

/* Settings → Look & Home → Icons → Streak flame / Streak freeze: pick one of openGym's icons or
   any emoji. It applies at once (and syncs, S.flameIcon / S.freezeIcon), the preview on top
   shows it with the tints worked out from its colour (lib/streak-icons.js), Reset puts the
   default back. */

const NAMES: Record<string, string> = {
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
}

export function StreakIconPicker(props: { kind: StreakKind }) {
  const kind = untrack(() => props.kind)
  const update = useStore.getState().update
  const own = useStore.select(({ S }) => iconChoice(S, kind), sameChoice)
  const [typed, setTyped] = createSignal(
    untrack(() => {
      const choice = own()
      return choice?.k === 'emoji' ? choice.v : ''
    }),
  )
  const [bad, setBad] = createSignal(false)
  const key = keyFor(kind)
  const set = (pick: Pick<StreakIcon, 'k' | 'v'> | null) => {
    const v = pickValue(kind, pick)
    update((s) => {
      if (v) s[key] = v
      else delete s[key]
    })
  }
  const onType = (raw: string) => {
    setTyped(raw)
    const em = firstEmoji(raw)
    setBad(!!raw.trim() && !em)
    if (em) set({ k: 'emoji', v: em })
  }
  const current = createMemo(() => {
    const choice = own()
    return choice ? choice.k + ':' + choice.v : 'def'
  })
  const choices = choicesFor(kind)
  return (
    <div class="sip">
      <h3>{streakIconTitle(kind)}</h3>
      {/* The preview: the streak line and a frozen week, tinted from the pick, in this theme. */}
      <div {...sx('sip-preview', styles.sipPreview)} aria-hidden="true">
        <div {...sx('sip-p-line', componentStyles.sipPLine)}>
          <ReactIsland component={StreakFlame} />
          <b>{`${12} week streak`}</b>
          <ReactIsland component={Freezes} props={{ n: 2 }} />
        </div>
        <div {...sx('sip-p-week', componentStyles.sipPWeek)}>
          {Array.from({ length: 7 }, (_, i) => (
            <span class="cal-d wk-frozen">
              <span>{i + 13}</span>
            </span>
          ))}
          <span class="cal-wk">
            <span class="wk-frz">
              <ReactIsland component={FreezeGlyph} />
            </span>
          </span>
        </div>
      </div>
      <div class="small muted sip-cap">The colors around it follow your pick, in light and dark.</div>

      <div class="sip-h small muted">RepLedger icons</div>
      <div class="glyph-grid sip-grid" role="radiogroup" aria-label="RepLedger icons">
        <For each={choices}>
          {(ch) => {
            const on = () => (ch.def ? current() === 'def' : current() === 'icon:' + ch.v)
            const tint = { '--sip-c': ch.c, '--sip-cl': inkFor(ch.c, 'light') }
            return (
              <button
                type="button"
                role="radio"
                aria-checked={on() ? 'true' : 'false'}
                aria-label={NAMES[ch.v] || 'Default'}
                class={'glyph-cell sip-cell' + (on() ? ' on' : '')}
                style={tint}
                onClick={() => {
                  setTyped('')
                  setBad(false)
                  set(ch.def ? null : { k: 'icon', v: ch.v })
                }}
              >
                {ch.def && kind === 'flame' ? (
                  <ReactIsland component={StreakFlame} props={{ plain: true }} />
                ) : (
                  <Icon name={ch.v} />
                )}
              </button>
            )
          }}
        </For>
      </div>

      <div class="sip-h small muted">Or any emoji</div>
      <div {...sx('sip-emoji', styles.sipEmoji)}>
        <For each={EMOJI_IDEAS[kind]}>
          {(e) => (
            <button
              type="button"
              class={'glyph-cell sip-cell sip-e' + (current() === 'emoji:' + e ? ' on' : '')}
              aria-pressed={current() === 'emoji:' + e ? 'true' : 'false'}
              onClick={() => {
                setTyped(e)
                setBad(false)
                set({ k: 'emoji', v: e })
              }}
            >
              {e}
            </button>
          )}
        </For>
      </div>
      <input
        class="input sip-input"
        value={typed()}
        onInput={(e) => onType(e.currentTarget.value)}
        maxlength={24}
        inputmode="text"
        autocomplete="off"
        aria-label="Or any emoji"
        placeholder="Type or paste an emoji"
        aria-invalid={bad() ? 'true' : 'false'}
        aria-describedby={bad() ? 'sip-bad' : undefined}
      />
      <Show when={bad()}>
        <div id="sip-bad" class="small sip-bad" role="status">
          That one is not an emoji. Any emoji works, letters do not.
        </div>
      </Show>

      <div style={{ height: '14px' }} />
      <Button
        icon="reset"
        disabled={!own()}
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
