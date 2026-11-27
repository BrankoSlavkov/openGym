/** @jsxImportSource @solidjs/web */
// One card of the year or month stories (migration-plan.md, A6; was Card in Wrapped.tsx): the
// kicker, the big number or word, lines, the body map, bars or tiles, each coming up in turn.
// Drawn anew for every card (Wrapped.solid.tsx keys it on the card's id).
import { For, Show, untrack } from 'solid-js'
import type { StoryCard } from '../../lib/wrapped-cards.ts'
import type { MuscleLoad } from '../../lib/muscles.ts'
import type { AppState } from '../../lib/domain-types.ts'
import { sx } from '../../solid/sx.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { styles as x } from '../Wrapped.styles.ts'
import { createCountUp } from './create-count-up.solid.ts'
import { BodyMap } from './react-wrapped-parts.ts'

export interface WrappedCardProps {
  card: StoryCard
  index: number
  total: number
  still: boolean
  covered: boolean
  load: MuscleLoad
  body?: AppState['body']
  onHideBody: () => void
}

const delay = (step: number) => ({ '--d': String(step) })
const nfmt = (n: number) => {
  try {
    return new Intl.NumberFormat('en-GB').format(n)
  } catch {
    return String(n)
  }
}
const mapClass = sx(null, x.mapBody).class

export default function WrappedCard(props: WrappedCardProps) {
  const anim = () => [props.still && x.still, props.covered && x.paused]
  const up = () => [x.up, ...anim()]
  // Reduce Motion is read once per card, as before.
  const count = createCountUp(
    () => props.card.num,
    untrack(() => props.still),
  )
  const barMax = () => Math.max(1, ...(props.card.bars ?? []))
  const tiles = () => {
    const t = props.card.tiles ?? []
    return [...t.filter((x) => !x.wide), ...t.filter((x) => x.wide)]
  }
  return (
    <div
      {...sx(['wr-card', 'wr-' + props.card.id], x.card)}
      role="group"
      aria-roledescription="Card"
      aria-label={`${props.index + 1} of ${props.total}`}
    >
      <div {...sx(null, x.kicker, ...up())} style={delay(0)}>
        {props.card.kicker}
      </div>
      <div {...sx('wr-body', x.body, ...up())}>
        <Show when={props.card.bigKind === 'number' && props.card.big}>
          <div {...sx(null, x.big, props.card.id === 'intro' && x.bigIntro, ...up())} style={delay(1)}>
            <span class="wr-num" aria-hidden={count() != null ? 'true' : undefined}>
              {count() != null ? nfmt(count() ?? 0) : props.card.big}
            </span>
            <Show when={count() != null}>
              <span class="vh">{props.card.big}</span>
            </Show>
            <Show when={props.card.unit}>
              <span {...sx(null, x.unit)}> {props.card.unit}</span>
            </Show>
          </div>
        </Show>
        <Show when={props.card.bigKind === 'text' && props.card.big}>
          <div
            {...sx(null, x.bigText, props.card.id === 'personality' && x.bigTextPersonality, ...up())}
            style={delay(1)}
          >
            {props.card.big}
          </div>
        </Show>
        <Show when={props.card.title}>
          <div {...sx(null, x.title, props.card.bigKind === 'none' && x.titleLg, ...up())} style={delay(2)}>
            {props.card.title}
          </div>
        </Show>
        <For each={props.card.lines || []}>
          {(line, i) => (
            <div {...sx(null, x.line, ...up())} style={delay(3 + i())}>
              {line}
            </div>
          )}
        </For>
        <Show when={props.card.map}>
          <div {...sx(null, x.map, ...up())} style={delay(4)} aria-hidden="true">
            <ReactIsland component={BodyMap} props={{ load: props.load, body: props.body, className: mapClass }} />
          </div>
        </Show>
        <Show when={props.card.bars}>
          {(bars) => (
            <div {...sx(null, x.bars, ...up())} style={delay(4)} aria-hidden="true">
              <For each={bars()}>
                {(n, i) => (
                  <div {...sx(null, x.bar)}>
                    <i
                      {...sx(null, x.barFill, i() === props.card.barPeak && x.barFillPeak, ...anim())}
                      style={{ height: Math.max(6, (n / barMax()) * 100) + '%', '--b': String(i()) }}
                    />
                    <span {...sx(null, x.barLabel, i() === props.card.barPeak && x.barLabelPeak)}>
                      {(props.card.barLabels?.[i()] || '').slice(0, 1)}
                    </span>
                  </div>
                )}
              </For>
            </div>
          )}
        </Show>
        <Show when={props.card.tiles}>
          <div {...sx(null, x.tiles, ...up())} style={delay(3)}>
            <For each={tiles()}>
              {(tile, i) => (
                <div {...sx(null, x.tile, tile.wide && x.tileWide, ...anim())} style={{ '--t': String(i()) }}>
                  <div {...sx(null, x.tileLabel)}>{tile.label}</div>
                  <div {...sx(null, x.tileValue)}>{tile.value}</div>
                </div>
              )}
            </For>
          </div>
        </Show>
        <Show when={props.card.hideable}>
          <button
            type="button"
            {...sx('wr-hide', x.hide, ...up())}
            style={delay(6)}
            onClick={(e) => {
              e.stopPropagation()
              props.onHideBody()
            }}
          >
            Leave body weight out of my year
          </button>
        </Show>
      </div>
    </div>
  )
}
