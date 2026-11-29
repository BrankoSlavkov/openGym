/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../TrainerMember.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerMember.styles.ts'
import { createMemo, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { MemberDetail, WeekCount } from '../trainer-types.ts'
import { fmtDate, fmtDaysAgo, fmtNum, todayISO } from '../../lib/format.ts'
import { exName } from '../../lib/trainer-core.ts'
import { FlagPill } from './FlagPill.solid.tsx'
import { Spark } from './Spark.solid.tsx'

// Sessions per week as bars, the last one this week. Numbers on top, so it reads without a legend.
function WeekBars(props: { weeks: { week: string; sessions: number }[] }) {
  const max = createMemo(() => Math.max(1, ...props.weeks.map((w) => w.sessions)))
  return (
    <div
      class={sx('tr-bars', styles.trBars).class}
      role="img"
      aria-label={`Sessions per week, last ${props.weeks.length} weeks: ${props.weeks.map((w) => w.sessions).join(', ')}`}
    >
      <For each={props.weeks}>
        {(w, i) => (
          <div class={'tr-bar' + (i() === props.weeks.length - 1 ? ' now' : '')}>
            <span class={sx('tr-bar-n', styles.trBarN).class}>{w.sessions || ''}</span>
            <span
              class="tr-bar-f"
              style={{ height: `${Math.max(w.sessions ? 10 : 3, Math.round((w.sessions / max()) * 100))}%` }}
            />
            <span class={sx('tr-bar-l', styles.trBarL).class}>{fmtDate(w.week).replace(/\s.*/, '')}</span>
          </div>
        )}
      </For>
    </div>
  )
}

function Tile(props: { label: string; value: JSX.Element; sub?: JSX.Element }) {
  return (
    <div class={sx('tr-tile', styles.trTile).class}>
      <div class={sx('tr-tile-l', styles.trTileL).class}>{props.label}</div>
      <div class={sx('tr-tile-v', styles.trTileV).class}>{props.value}</div>
      <Show when={props.sub}>
        <div class="tr-tile-s">{props.sub}</div>
      </Show>
    </div>
  )
}

function fmtLastWorkout(last: string | null | undefined, today: string) {
  return last ? fmtDaysAgo(last, today) : 'Not yet'
}

function weekLine(week?: WeekCount) {
  return week ? (week.planned ? `${week.done} / ${week.planned}` : String(week.done)) : '–'
}

export function Overview(props: { d: MemberDetail }) {
  const m = createMemo(() => props.d.metrics),
    bw = createMemo(() => props.d.bodyweight)
  const today = createMemo(() => props.d.today || todayISO())
  const lastWeigh = createMemo(() => bw()?.entries.at(-1))
  return (
    <>
      <Show when={m()}>
        {(m) => {
          const week = () => m().week
          const last = () => m().lastWorkout
          return (
            <div class={sx('tr-tiles', styles.trTiles).class}>
              <Tile label="Last workout" value={fmtLastWorkout(last(), today())} />
              <Tile label="Streak" value={`${m().streak ?? 0} wk`} />
              <Tile label="This week" value={weekLine(week())} sub={m().week?.planned ? 'done of planned' : null} />
              <Tile label="Per week" value={fmtNum(m().perWeek ?? 0)} sub="last 4 weeks" />
            </div>
          )
        }}
      </Show>
      <Show when={m()?.flags?.length}>
        <div class="tr-flags tr-flags-wide">
          <For each={m()?.flags}>{(f) => <FlagPill f={f} exNames={props.d.customEx} />}</For>
        </div>
      </Show>
      <Show when={m()?.stats?.weeks}>
        {(weeks) => (
          <div class="tr-card">
            <div class="tr-card-t">Sessions per week</div>
            <WeekBars weeks={weeks()} />
          </div>
        )}
      </Show>
      <Show when={m()?.stats?.lifts?.length}>
        <div class="tr-card">
          <div class="tr-card-t">Best estimated 1RM, last 120 days</div>
          <For each={m()?.stats?.lifts}>
            {(l) => {
              const pct = l.before ? Math.round(((l.e1rm - l.before) / l.before) * 100) : 0
              return (
                <div class="tr-line">
                  <span class={sx('tr-line-t', styles.trLineT).class}>{exName(l.id, props.d.customEx)}</span>
                  <span class="tr-line-v">
                    {fmtNum(l.e1rm)} {props.d.unit}
                    <Show when={pct !== 0}>
                      <b class={pct > 0 ? 'up' : 'down'}>
                        {' '}
                        {pct > 0 ? '+' : ''}
                        {pct}%
                      </b>
                    </Show>
                  </span>
                </div>
              )
            }}
          </For>
        </div>
      </Show>
      <Show when={lastWeigh()}>
        {(lastWeigh) => (
          <div class="tr-card">
            <div class="tr-card-t">Body weight</div>
            <div class={sx('tr-weight', componentStyles.trWeight).class}>
              <div>
                <span class={sx('tr-weight-v', styles.trWeightV).class}>{fmtNum(lastWeigh().w)}</span>{' '}
                <span class="muted">{props.d.unit}</span>
                <div class="tr-tile-s">
                  {fmtDate(lastWeigh().d)}
                  {bw()?.targetW ? ' · ' + `Goal ${fmtNum(bw()?.targetW ?? 0)} ${props.d.unit}` : ''}
                </div>
              </div>
              <Spark points={bw()?.entries.slice(-30) ?? []} />
            </div>
          </div>
        )}
      </Show>
      <Show when={!m() && !bw()}>
        <p class="tr-empty">No key numbers shared. The other tabs show what is.</p>
      </Show>
    </>
  )
}
