/** @jsxImportSource @solidjs/web */
// Stats' weekly cardio card in Solid (migration-plan.md, D5a), beside CardioWeek.tsx until Stats (D5b)
// is Solid: the first goal big with its bars, the others as small rows. What it shows is
// cardio-week-core.ts; the goals sheet is stats-sheets/CardioGoalsSheet.solid.tsx.
import { createMemo, For, Show } from 'solid-js'
import type { AppState } from '../lib/domain-types.ts'
import { sx } from '../solid/sx.ts'
import Button from './Button.solid.tsx'
import { cardioWeekModel } from './cardio-week-core.ts'
import { styles } from './CardioWeek.styles.ts'
import Icon from './Icon.solid.tsx'
import { cardioGoalsSheet } from './sheets/solid-sheets-lazy.ts'

export default function CardioWeekCard(props: { S: AppState }) {
  const model = createMemo(() => cardioWeekModel(props.S))
  return (
    <Show when={model()}>
      {(m) => (
        <div class="card cardio-week" data-cardio-week="true">
          <div class="row between" style={{ 'align-items': 'flex-start' }}>
            <div>
              <h2 style={{ margin: '0' }}>Cardio this week</h2>
              <Show when={m().kind}>
                {(k) => (
                  <div class="small muted cardio-kind">
                    <Icon name={k().icon} />
                    {k().label}
                  </div>
                )}
              </Show>
              <div class="cardio-num">{m().line}</div>
              <Show when={m().reached}>
                <div class="small cardio-done">Goal reached. Your heart says thanks.</div>
              </Show>
            </div>
            <Button size="sm" icon="target" onClick={() => cardioGoalsSheet()}>
              {m().button}
            </Button>
          </div>
          <Show when={m().goal}>
            {(g) => <Bar label="Cardio this week" max={g().max} now={g().now} p={g().p} block />}
          </Show>
          <Show when={m().rows.length > 0}>
            <ul class="cardio-goals">
              <For each={m().rows} keyed={(g) => g.key}>
                {(g) => (
                  <li class={'cardio-goal-row' + (g().met ? ' met' : '')} data-goal={g().key}>
                    <Icon name={g().icon} />
                    <span class="cg-name">{g().name}</span>
                    <span class="cg-num">{g().text}</span>
                    <Bar label={g().name} max={g().max} now={g().now} p={g().p} />
                  </li>
                )}
              </For>
            </ul>
          </Show>
          <div {...sx('cardio-bars', styles.cardioBars)} role="img" aria-label={m().barsLabel}>
            <Show when={m().goal}>
              {(g) => (
                <span {...sx('cardio-goal', styles.cardioGoal)} style={{ '--g': String(g().g) }} aria-hidden="true" />
              )}
            </Show>
            <For each={m().bars} keyed={(b) => b.key}>
              {(b) => <span class={b().cls} style={{ '--h': String(b().h) }} aria-hidden="true" />}
            </For>
          </div>
          <div class="row between small muted cardio-axis">
            <span>{m().from}</span>
            <span>This week</span>
          </div>
        </div>
      )}
    </Show>
  )
}

/** A goal's progress; the card's own is a block, a small row's sits in its line. */
function Bar(props: { label: string; max: number; now: number; p: number; block?: boolean }) {
  return (
    <Show
      when={props.block}
      fallback={
        <span
          class="pbar"
          role="progressbar"
          aria-label={props.label}
          aria-valuemin={0}
          aria-valuemax={props.max}
          aria-valuenow={props.now}
        >
          <i style={{ '--p': String(props.p) }} />
        </span>
      }
    >
      <div
        class="pbar"
        role="progressbar"
        aria-label={props.label}
        aria-valuemin={0}
        aria-valuemax={props.max}
        aria-valuenow={props.now}
      >
        <i style={{ '--p': String(props.p) }} />
      </div>
    </Show>
  )
}
