import { useMemo } from 'react'
import type { AppState, DeloadCycle } from '../lib/domain-types.ts'

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate, weekKey, weekStartOf } from '../lib/format.ts'
import { programmeStatus } from '../lib/programmes.ts'
import {
  deloadCycleOf,
  deloadWhy,
  nextDeloadWeek,
  deloadSuggestion,
  plusWeeks,
  pushBack,
  skipDeload,
  addDeload,
  dismissSuggestion,
  setDeloadEvery,
  setDeloadAuto,
  EVERY_CHOICES,
  DELOAD_SET_SHARE,
} from '../lib/deload-cycle.ts'
import CardHead from './CardHead.tsx'
import { Button, Row, Segmented, Switch } from './ui.tsx'

type DeloadView =
  | { kind: 'now' | 'next'; wk: string }
  | { kind: 'ask'; wk: string; reason: NonNullable<ReturnType<typeof deloadSuggestion>>['reason'] }

/* Deload weeks without a programme (lib/deload-cycle.js). Home says it when this week or next
   week is one, with a one-tap way to move it, and asks when the numbers (and the daily form,
   when it is logged) say a lighter week would help. Settings → Advanced → Deload weeks sets the
   rhythm. No card at all with a programme running: its own weeks decide. */

const pct = Math.round((1 - DELOAD_SET_SHARE) * 100)

export function DeloadCard({ S }: { S: AppState }) {
  const today = todayISO()
  const update = useStore((s) => s.update)
  const view = useMemo<DeloadView | null>(() => {
    if (programmeStatus(S, today)?.current) return null
    const cur = weekKey(today, weekStartOf(S))
    if (deloadWhy(S, cur)) return { kind: 'now', wk: cur }
    const next = plusWeeks(cur, 1)
    if (deloadWhy(S, next)) return { kind: 'next', wk: next }
    const sug = deloadSuggestion(S, today)
    return sug ? { kind: 'ask', wk: sug.week, reason: sug.reason } : null
  }, [S.deloadCycle, S.workouts, S.weekStart, S.programme, S.programmes, today]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!view) return null
  const toast = (msg: string, undo?: DeloadCycle) =>
    useUI.getState().toast(
      msg,
      undo
        ? {
            action: 'Undo',
            onAction: () =>
              update((s) => {
                s.deloadCycle = undo
              }),
          }
        : undefined,
    )
  const before = S.deloadCycle ? structuredClone(S.deloadCycle) : undefined
  const act = (fn: (state: AppState) => void, msg: string) => {
    update((s) => {
      fn(s)
    })
    toast(msg, before)
  }
  if (view.kind === 'ask') {
    const why =
      view.reason === 'both'
        ? 'Your numbers dipped for two weeks and your check-ins say tired.'
        : view.reason === 'form'
          ? 'Your check-ins say tired, and the numbers are not climbing.'
          : 'Your numbers dipped for two weeks running.'
    return (
      <div className="card deload-card" data-deload="ask">
        <CardHead
          icon="battery"
          tint="var(--indigo)"
          eyebrow="Deload week?"
          title="A lighter week might do more than a harder one."
          sub={why}
        />
        <div className="card-head-indent row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button
            size="sm"
            variant="tinted"
            onClick={() => act((s) => addDeload(s, view.wk), 'Next week is a deload. Enjoy it.')}
          >
            Make next week one
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => act((s) => dismissSuggestion(s, today), 'Fair enough. Asking again next week.')}
          >
            Not now
          </Button>
        </div>
      </div>
    )
  }
  const now = view.kind === 'now'
  return (
    <div className="card deload-card" data-deload={view.kind}>
      <CardHead
        icon="battery"
        tint="var(--indigo)"
        eyebrow={now ? 'Deload week' : 'Next week: deload'}
        title={now ? `${pct}% fewer sets, same weights. Recharge.` : `Next week runs ${pct}% fewer sets. Same weights.`}
        sub={now ? 'It stays out of your progression, so nothing goes up or down.' : `Starts ${fmtDate(view.wk)}.`}
      />
      <div className="card-head-indent row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <Button
          size="sm"
          variant="tinted"
          icon="calendar"
          onClick={() => act((s) => pushBack(s, view.wk), `Moved to the week of ${fmtDate(plusWeeks(view.wk, 1))}.`)}
        >
          Push it back a week
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            act((s) => skipDeload(s, view.wk), now ? 'Full week it is.' : 'Skipped. Next week trains as usual.')
          }
        >
          {now ? 'Not this week' : 'Skip this one'}
        </Button>
      </div>
    </div>
  )
}

/** Settings → Advanced: the rhythm and the automatic suggestion. */
export function DeloadRows() {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const c = deloadCycleOf(S)
  const next = c.every ? nextDeloadWeek(S) : null
  return (
    <>
      <Row
        icon="battery"
        iconTint="var(--indigo)"
        title="Deload weeks"
        subtitle={
          c.every
            ? next
              ? `Every ${c.every} weeks. Next one: week of ${fmtDate(next)}.`
              : `Every ${c.every} weeks.`
            : 'A lighter week on a rhythm, no programme needed.'
        }
      >
        <Segmented
          className="seg-inline"
          value={String(c.every)}
          options={EVERY_CHOICES.map((n) => ({ value: String(n), label: n ? String(n) : 'Off' }))}
          onChange={(v) =>
            update((s) => {
              setDeloadEvery(s, Number(v))
            })
          }
        />
      </Row>
      <Row
        icon="sparkles"
        iconTint="var(--indigo)"
        title="Suggest a deload when I need one"
        subtitle="When your numbers dip two weeks running (and your check-ins say tired, if you log them), Home asks."
      >
        <Switch
          aria-label="Suggest a deload when I need one"
          checked={c.auto}
          onChange={(v) =>
            update((s) => {
              setDeloadAuto(s, v)
            })
          }
        />
      </Row>
    </>
  )
}
