/** @jsxImportSource @solidjs/web */
// Deload weeks without a programme on Home (lib/deload-cycle.js), in Solid (migration-plan.md, C1;
// the card was in DeloadCard.tsx, which keeps Settings' DeloadRows). Home says it when this week or
// next week is one, with a one-tap way to move it, and asks when the numbers (and the daily form,
// when it is logged) say a lighter week would help. Settings → Advanced → Deload weeks sets the
// rhythm. No card at all with a programme running: its own weeks decide.
import { Match, Switch } from 'solid-js'
import type { AppState, DeloadCycle } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate, weekKey, weekStartOf } from '../lib/format.ts'
import { programmeStatus } from '../lib/programmes.ts'
import {
  deloadWhy,
  deloadSuggestion,
  plusWeeks,
  pushBack,
  skipDeload,
  addDeload,
  dismissSuggestion,
  DELOAD_SET_SHARE,
} from '../lib/deload-cycle.ts'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
import CardHead from './CardHead.solid.tsx'
import Button from './Button.solid.tsx'

type DeloadView =
  | { kind: 'now' | 'next'; wk: string }
  | { kind: 'ask'; wk: string; reason: NonNullable<ReturnType<typeof deloadSuggestion>>['reason'] }

const pct = Math.round((1 - DELOAD_SET_SHARE) * 100)

function viewOf(S: AppState, today: string): DeloadView | null {
  if (programmeStatus(S, today)?.current) return null
  const cur = weekKey(today, weekStartOf(S))
  if (deloadWhy(S, cur)) return { kind: 'now', wk: cur }
  const next = plusWeeks(cur, 1)
  if (deloadWhy(S, next)) return { kind: 'next', wk: next }
  const sug = deloadSuggestion(S, today)
  return sug ? { kind: 'ask', wk: sug.week, reason: sug.reason } : null
}

// A change, said so, with Undo back to the cycle as it was before it.
function act(fn: (state: AppState) => void, msg: string) {
  const { S, update } = useStore.getState()
  const before: DeloadCycle | undefined = S.deloadCycle ? structuredClone(S.deloadCycle) : undefined
  update((s) => {
    fn(s)
  })
  useUI.getState().toast(
    msg,
    before
      ? {
          action: 'Undo',
          onAction: () =>
            useStore.getState().update((s) => {
              s.deloadCycle = before
            }),
        }
      : undefined,
  )
}

const askOf = (v: DeloadView | null) => (v?.kind === 'ask' ? v : null)

const WHY = {
  both: 'Your numbers dipped for two weeks and your check-ins say tired.',
  form: 'Your check-ins say tired, and the numbers are not climbing.',
}

export function DeloadCard(props: { S: AppState }) {
  const today = () => todayISO()
  const view = createDepsMemo(
    () => [props.S.deloadCycle, props.S.workouts, props.S.weekStart, props.S.programme, props.S.programmes, today()],
    () => viewOf(props.S, today()),
  )
  return (
    <Switch>
      <Match when={askOf(view())}>
        {(v) => (
          <div class="card deload-card" data-deload="ask">
            <CardHead
              icon="battery"
              tint="var(--indigo)"
              eyebrow="Deload week?"
              title="A lighter week might do more than a harder one."
              sub={WHY[v().reason as keyof typeof WHY] ?? 'Your numbers dipped for two weeks running.'}
            />
            <div class="card-head-indent row" style={{ gap: '8px', 'flex-wrap': 'wrap' }}>
              <Button
                size="sm"
                variant="tinted"
                onClick={() => act((s) => addDeload(s, v().wk), 'Next week is a deload. Enjoy it.')}
              >
                Make next week one
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => act((s) => dismissSuggestion(s, today()), 'Fair enough. Asking again next week.')}
              >
                Not now
              </Button>
            </div>
          </div>
        )}
      </Match>
      <Match when={view()}>
        {(v) => {
          const now = () => v().kind === 'now'
          return (
            <div class="card deload-card" data-deload={v().kind}>
              <CardHead
                icon="battery"
                tint="var(--indigo)"
                eyebrow={now() ? 'Deload week' : 'Next week: deload'}
                title={
                  now()
                    ? `${pct}% fewer sets, same weights. Recharge.`
                    : `Next week runs ${pct}% fewer sets. Same weights.`
                }
                sub={
                  now() ? 'It stays out of your progression, so nothing goes up or down.' : `Starts ${fmtDate(v().wk)}.`
                }
              />
              <div class="card-head-indent row" style={{ gap: '8px', 'flex-wrap': 'wrap' }}>
                <Button
                  size="sm"
                  variant="tinted"
                  icon="calendar"
                  onClick={() =>
                    act((s) => pushBack(s, v().wk), `Moved to the week of ${fmtDate(plusWeeks(v().wk, 1))}.`)
                  }
                >
                  Push it back a week
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    act(
                      (s) => skipDeload(s, v().wk),
                      now() ? 'Full week it is.' : 'Skipped. Next week trains as usual.',
                    )
                  }
                >
                  {now() ? 'Not this week' : 'Skip this one'}
                </Button>
              </div>
            </div>
          )
        }}
      </Match>
    </Switch>
  )
}
