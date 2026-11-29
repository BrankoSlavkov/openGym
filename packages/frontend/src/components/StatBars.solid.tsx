/** @jsxImportSource @solidjs/web */
// The Stats bar system in Solid (migration-plan.md, D5a), beside StatBars.tsx until Stats (D5b) is
// Solid: BarRow, StackBar and ChartLegend with the same classes, scale and accessible names. The
// scale, the classes and the swatch rules are stat-bars-core.ts, shared with the React one.
import { For, omit, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { sx } from '../solid/sx.ts'
import { tappable } from '../solid/tappable.ts'
import { componentStyles, styles } from './StatBars.styles.ts'
import { bandBox, barRowClass, pct, stackLabel, swatchStyle, tickStart } from './stat-bars-core.ts'

export type LegendItem = {
  key?: string
  label: string
  mark?: string
  color?: string
  opacity?: number
  value?: JSX.Element
  muted?: boolean
}
export type StackPart = { key: string; label: string; n: number; share: number; color: string; opacity?: number }
type BarRowProps = Omit<JSX.HTMLAttributes<HTMLDivElement>, 'onClick'> & {
  label: JSX.Element
  labelClass?: string
  value: JSX.Element
  fill?: number
  band?: readonly [number, number] | null
  tick?: number | null
  tone?: string
  onClick?: () => void
  ariaLabel?: string
  after?: JSX.Element
  class?: string
}

const num = (v: number | undefined) => (v == null ? undefined : String(v))

/** One amount on a shared scale (see StatBars.tsx for the tones, the band and the tick). */
export function BarRow(props: BarRowProps) {
  const rest = omit(
    props,
    'label',
    'labelClass',
    'value',
    'fill',
    'band',
    'tick',
    'tone',
    'onClick',
    'ariaLabel',
    'class',
    'after',
  )
  return (
    <div
      class={barRowClass(props.tone ?? 'neutral', !!props.onClick, props.class)}
      role={props.onClick ? 'button' : 'group'}
      aria-label={props.ariaLabel}
      {...(props.onClick ? tappable(() => props.onClick?.()) : {})}
      {...rest}
    >
      <span class={'sbar-n' + (props.labelClass ? ' ' + props.labelClass : '')}>{props.label}</span>
      <span {...sx('sbar-t', styles.sbarT)} aria-hidden="true">
        <Show when={props.band}>
          {(band) => (
            <span
              class="sbar-band"
              style={{ 'inset-inline-start': bandBox(band()).start, width: bandBox(band()).width }}
            />
          )}
        </Show>
        <span class="sbar-f" style={{ width: pct(props.fill ?? 0) }} />
        <Show when={props.tick != null}>
          <span {...sx('sbar-tick', styles.sbarTick)} style={{ 'inset-inline-start': tickStart(props.tick!) }} />
        </Show>
      </span>
      <span class="sbar-v">{props.value}</span>
      {props.after}
    </div>
  )
}

/** A share of a whole as one bar, its legend under it carrying every part's value. */
export function StackBar(props: {
  parts: StackPart[]
  ariaLabel: string
  fmtValue?: (part: StackPart) => JSX.Element
}) {
  const fmt = (p: StackPart) => (props.fmtValue ? props.fmtValue(p) : p.n)
  return (
    <div class="sstack">
      <div
        {...sx('sstack-bar', componentStyles.sstackBar)}
        role="img"
        aria-label={stackLabel(props.ariaLabel, props.parts, fmt)}
      >
        <For each={props.parts.filter((p) => p.share > 0)} keyed={(p) => p.key}>
          {(p) => <span style={{ 'flex-grow': String(p().share), background: p().color, opacity: num(p().opacity) }} />}
        </For>
      </div>
      <ChartLegend
        class={sx('sstack-legend', componentStyles.sstackLegend).class}
        items={props.parts.map((p) => ({
          key: p.key,
          mark: 'fill',
          color: p.color,
          opacity: p.opacity,
          label: p.label,
          value: fmt(p),
          muted: !(p.share > 0),
        }))}
      />
    </div>
  )
}

const swatch = (it: LegendItem) => {
  const st = swatchStyle(it.color, it.opacity)
  return st ? { '--m': st.m, opacity: num(st.opacity) } : undefined
}

/** One legend style for every Stats chart: a swatch drawn as the mark it explains. */
export function ChartLegend(props: { items: LegendItem[]; class?: string }) {
  return (
    <ul class={'slegend' + (props.class ? ' ' + props.class : '')}>
      <For each={props.items} keyed={(it) => it.key || it.label}>
        {(it) => (
          <li class={it().muted ? 'muted' : undefined}>
            <span class={'slegend-m ' + (it().mark || 'fill')} style={swatch(it())} aria-hidden="true" />
            <span class="slegend-l">{it().label}</span>
            <Show when={it().value != null}>
              <span class="slegend-v">{it().value}</span>
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}
