/** @jsxImportSource @solidjs/web */
// The recovery hint on Home (lib/recovery-hint.js), in Solid (migration-plan.md, C1; was
// RecoveryHint.tsx): one short, kind line about what has rested and what is still recovering. Put
// away for the day with the ×, off in Settings → Look & Home.
import { createMemo, Show } from 'solid-js'
import type { AppState } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'
import Button from './Button.solid.tsx'
import CardHead from './CardHead.solid.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import { fatigueOf, LB_TO_KG } from '../lib/recovery.ts'
import { recoveryHint, hintText } from '../lib/recovery-hint.ts'
import { lastBW } from '../lib/history.ts'
import { activityStimuli } from '../lib/activities.ts'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
import { dayOverrideSheet } from './sheets/solid-sheets-lazy.ts'

type HintState = AppState & { unit?: string; recoveryHint?: boolean; recoveryHintDay?: string | null }

function hintOf(S: HintState, today: string) {
  if (S.recoveryHint === false || S.recoveryHintDay === today) return null
  const now = Date.now()
  const bw = lastBW(S)
  const bodyweightKg = bw && bw.w > 0 ? (S.unit === 'lb' ? bw.w * LB_TO_KG : bw.w) : undefined
  return recoveryHint(S, {
    now,
    today,
    fatigue: fatigueOf(S.workouts ?? [], now, { bodyweightKg, unit: S.unit, activities: activityStimuli(S, now) }),
  })
}

// Put away for today, said so, with a way back: the card returns tomorrow on its own.
function dismiss() {
  const today = todayISO()
  useStore.getState().update((s: AppState) => {
    s.recoveryHintDay = today
  })
  useUI.getState().toast('Hidden for today. Back tomorrow.', {
    action: 'Undo',
    onAction: () =>
      useStore.getState().update((s: AppState) => {
        s.recoveryHintDay = null
      }),
  })
}

export default function RecoveryHint(props: { S: HintState }) {
  const hint = createDepsMemo(
    () => {
      const S = props.S
      return [
        S.workouts,
        S.activities,
        S.activityRecovery,
        S.recoveryHint,
        S.recoveryHintDay,
        S.active,
        S.week,
        S.dayPlan,
        S.queue,
        S.routines,
        S.unit,
        todayISO(),
        new Date().getHours(),
      ]
    },
    () => hintOf(props.S, todayISO()),
  )
  // What the card says, or nothing: the hint and its two lines read together.
  const card = createMemo(() => {
    const h = hint()
    const text = hintText(h, todayISO())
    return h && text ? { kind: h.kind, title: text[0], sub: text[1] } : null
  })
  return (
    <Show when={card()}>
      {(c) => (
        <div class="card recovery-hint" data-hint={c().kind}>
          <CardHead
            icon="figureStrength"
            tint="var(--green)"
            eyebrow="Recovery"
            title={c().title}
            sub={c().sub}
            action={
              <button type="button" class="iconbtn" onClick={dismiss} aria-label="Hide for today">
                <Icon name="xmark" />
              </button>
            }
          />
          <Show when={c().kind === 'lighter'}>
            <div class="card-head-indent">
              <Button size="sm" variant="tinted" icon="swap" onClick={() => dayOverrideSheet(todayISO())}>
                Swap session
              </Button>
            </div>
          </Show>
        </div>
      )}
    </Show>
  )
}
