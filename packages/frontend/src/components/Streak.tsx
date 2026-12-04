/** @jsxImportSource @solidjs/web */
import { createMemo, createUniqueId, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { useStore } from '../store/useStore.ts'
import { FREEZE_MAX } from '../lib/streak.ts'
import { iconChoice } from '../lib/streak-icons.ts'
import type { StreakIcon } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'

import {
  MEDAL_EMOJI,
  flameOuterPath,
  flameInnerPath,
  medalBackRibbonPath,
  medalRibbonPath,
  medalStarPath,
} from './streak-symbols.ts'

type SymbolProps = { class?: string; style?: JSX.CSSProperties }

export function StreakFlame(props: SymbolProps & { lit?: boolean; plain?: boolean }) {
  const id = 'fl' + createUniqueId().replace(/[^a-zA-Z0-9]/g, '')
  const lit = () => props.lit !== false
  const flameIcon = useStore.select((s) => s.S.flameIcon)
  const own = createMemo(() => iconChoice({ flameIcon: flameIcon() }, 'flame'))
  const extra = () => (props.class ? ' ' + props.class : '')
  const defaultFlame = () => (
    <svg
      class={'flame' + (lit() ? ' lit glyph-svg' : ' out') + extra()}
      style={props.style}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      {...{ focusable: 'false' }}
    >
      <defs>
        <linearGradient id={id + 'o'} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" class="flame-s1" />
          <stop offset=".55" class="flame-s2" />
          <stop offset="1" class="flame-s3" />
        </linearGradient>
        <linearGradient id={id + 'i'} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" class="flame-s4" />
          <stop offset="1" class="flame-s5" />
        </linearGradient>
      </defs>
      <g class="flame-o">
        <path fill={`url(#${id}o)`} d={flameOuterPath} />
      </g>
      <g class="flame-i">
        <path fill={`url(#${id}i)`} d={flameInnerPath} />
      </g>
      <Show when={lit()}>{svgEmoji('🔥')}</Show>
    </svg>
  )
  return (
    <Show when={!props.plain && own()} fallback={defaultFlame()}>
      {(choice) => (
        <OwnSymbol own={choice()} cls={'flame flame-own' + (lit() ? ' lit' : ' out') + extra()} style={props.style} />
      )}
    </Show>
  )
}

// The emoji inside an svg of ours, in its 24×24 box, shown only with emoji chosen (index.css).
const svgEmoji = (e: string) => (
  <text class="glyph-e" x="12" y="19.5" text-anchor="middle" font-size="19">
    {e}
  </text>
)

export function Medal(props: { tier?: string; class?: string }) {
  const tier = () => props.tier ?? 'gold'
  const emoji = () => MEDAL_EMOJI[tier()]
  return (
    <svg
      class={'medal medal-' + tier() + (emoji() ? ' glyph-svg' : '') + (props.class ? ' ' + props.class : '')}
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden="true"
      {...{ focusable: 'false' }}
    >
      {/* Two straps crossing into a V: the right one is the left one mirrored, drawn first and a shade
        darker so it reads as the strap behind (it used to be a lopsided five-cornered patch). */}
      <path class="medal-rib medal-rib-back" d={medalBackRibbonPath} />
      <path class="medal-rib" d={medalRibbonPath} />
      <circle class="medal-disc" cx="12" cy="15.2" r="6.3" />
      <circle class="medal-ring" cx="12" cy="15.2" r="4.3" />
      <path class="medal-star" d={medalStarPath} />
      <Show when={emoji()}>{(e) => svgEmoji(e())}</Show>
    </svg>
  )
}

/** A chosen flame or freeze: an openGym icon in its own colour, or the emoji itself. */
function OwnSymbol(props: { own: StreakIcon; cls: string; style?: JSX.CSSProperties }) {
  return (
    <span class={props.cls + ' own-' + props.own.k} style={props.style} aria-hidden="true">
      {props.own.k === 'icon' ? <Icon name={props.own.v} /> : <span class="own-e">{props.own.v}</span>}
    </span>
  )
}

/**
 * The freeze's symbol: the snowflake (or ❄️ with Icons on Emoji), or the one picked in Settings →
 * Icons → Streak freeze. `on` false is a freeze still to earn: always the plain outline, so an
 * empty slot reads the same whatever was picked.
 */
export function FreezeGlyph(props: { on?: boolean; class?: string }) {
  const freezeIcon = useStore.select((s) => s.S.freezeIcon)
  const own = createMemo(() => iconChoice({ freezeIcon: freezeIcon() }, 'freeze'))
  const on = () => props.on !== false
  const extra = () => (props.class ? ' ' + props.class : '')
  return (
    <Show
      when={on() && own()}
      fallback={
        <span class={'frz-g' + (on() ? ' glyph' : '') + extra()} aria-hidden="true">
          <Icon name="snowflake" class={on() ? 'on' : ''} />
          <Show when={on()}>
            <span class="glyph-e">❄️</span>
          </Show>
        </span>
      }
    >
      {(choice) => <OwnSymbol own={choice()} cls={'frz-g frz-own' + extra()} />}
    </Show>
  )
}

/** Snowflakes for the freezes banked: filled chips are there, outlined ones still to earn. */
export function Freezes(props: { n: number; max?: number; class?: string }) {
  const max = () => props.max ?? FREEZE_MAX
  const label = () => `Streak freezes: ${props.n} of ${max()}`
  return (
    <Show when={max()}>
      <span class={'streak-freezes ' + (props.class ?? '')} role="img" aria-label={label()} title={label()}>
        <For each={Array.from({ length: max() }, (_, i) => i)}>
          {(i) => (
            <span class={'frz' + (i < props.n ? ' on' : '')}>
              <FreezeGlyph on={i < props.n} />
            </span>
          )}
        </For>
      </span>
    </Show>
  )
}
