/** @jsxImportSource @solidjs/web */
/* ---------------------------------- the plan ---------------------------------- */
// A proposed plan: paged through by routine, imported (with or without its week) or discarded.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { weekStartOf } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { scheduleModeOf } from '../../lib/rotation.ts'
import { appendChat, applyCreatedPlan, recordDismissal } from '../../lib/coach.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { resolvePending } from '../../components/coach/coach-requests.ts'
import { coachConfirm } from '../../components/coach/coach-sheet.solid.tsx'
import { Button, Switch } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { strOf } from './proposal-data.ts'
import RoutineBlock from './RoutineBlock.solid.tsx'
import RoutineTabs from './RoutineTabs.solid.tsx'
import type { CardProps } from './types.ts'
import WeekStrip from './WeekStrip.solid.tsx'
import { WIDE } from './wide.ts'

export default function PlanCard(props: CardProps) {
  const b = createMemo(() => props.p.bundle)
  const [tab, setTab] = createSignal(0)
  const weekDays = createMemo(() => new Set(Object.keys(b()?.week || {}).map(Number)))
  const routine = createMemo(() => {
    const list = b()?.routines ?? []
    return list[Math.min(tab(), list.length - 1)]
  })
  // Routines asked for in the chat ("make me 3 routines") come with no week. Switched on, an empty
  // week replaced yours with rest days, so there is nothing to switch then. A rotation still takes them.
  const inRotation = createMemo(() => scheduleModeOf(props.S) === 'rotation')
  const canSchedule = createMemo(() => inRotation() || weekDays().size > 0)
  const [schedule, setSchedule] = createSignal(untrack(canSchedule))

  const accept = () => {
    const bundle = b()
    if (!bundle) return
    const plan = { ...props.p, bundle }
    const withWeek = schedule() && canSchedule()
    try {
      useStore.getState().update((s) => {
        const res = applyCreatedPlan(s, plan, { schedule: withWeek })
        // `res.routines` is a count (plan-share.ts mergePlan), so `.length` on it was always undefined
        // and this always read the plan's own routine count; kept as it was.
        const n = bundle.routines.length
        appendChat(s, {
          role: 'coach',
          kind: 'applied',
          ref: res.logId,
          text: res.rotation
            ? `Imported! ${n} routines are in your plan and your rotation starts over with them. See you at the next session.`
            : withWeek
              ? `Imported! ${n} routines are in your plan and your week is set. See you at the next session.`
              : `Imported! ${n} routines are in your plan. Your week is unchanged; schedule them whenever you like.`,
        })
      })
      resolvePending({ accepted: ['plan'] }).catch(() => {})
      useUI.getState().toast('Your plan is live')
      void props.refresh()
    } catch (e) {
      useUI.getState().toast(requestErrorText(e, {}, 'That proposal can’t be read.'))
    }
  }
  const discard = () => {
    const p = props.p
    coachConfirm({
      title: 'Discard this plan?',
      message: 'Nothing is saved, and you can ask again anytime.',
      confirmText: 'Discard',
      danger: true,
      onConfirm: () => {
        useStore.getState().update((s) => {
          const ref = recordDismissal(s, p)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Discarded. Tell me what was off and I will build a different one.',
          })
        })
        resolvePending({ dismissed: true }).catch(() => {})
        void props.refresh()
      },
    })
  }

  return (
    <Show when={b()}>
      {(plan) => (
        <div {...sx(null, cc.msg, cc.msgCoach)} style={WIDE}>
          <div {...sx(null, pcard.card)}>
            <div {...sx(null, pcard.hd)}>
              <div {...sx(null, pcard.eyebrow)}>
                {(props.p.iteration ?? 0) > 1 ? `Revision ${props.p.iteration}` : 'Your plan'}
              </div>
              <h2 {...sx(null, pcard.h)}>{plan().name || 'Coach plan'}</h2>
              <Show when={plan().summary}>{(text) => <p {...sx(null, pcard.sum)}>{text()}</p>}</Show>
              <Show when={plan().basedOn}>
                <p {...sx(null, pcard.sum)} style={{ 'font-size': 'var(--fs-footnote)' }}>
                  {strOf(plan().basedOn)}
                </p>
              </Show>
            </div>

            <WeekStrip days={weekDays()} ws={weekStartOf(props.S)} />
            <RoutineTabs routines={plan().routines} tab={tab()} onTab={setTab} />
            <Show when={routine()}>
              {(r) => <RoutineBlock r={r()} unit={props.S.unit} speedUnit={speedUnitOf(props.S)} />}
            </Show>

            <Show when={canSchedule()}>
              <div {...sx(null, pcard.row)}>
                {/* In rotation mode the plan goes into the loop, which is what Home reads (#778). */}
                <span class="lrow-m">
                  <span class="lrow-t">
                    {inRotation() ? 'Use this plan in your rotation' : 'Use this weekly schedule'}
                  </span>
                  <span class="lrow-s">
                    {inRotation()
                      ? 'Replaces the sessions in your rotation and starts it over with the first one.'
                      : 'Replaces your current week. Days this plan leaves empty become rest days.'}
                  </span>
                </span>
                <Switch checked={schedule()} onChange={setSchedule} />
              </div>
            </Show>
            <div {...sx(null, pcard.note)}>
              The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
            </div>
            <div {...sx(null, pcard.ft)}>
              <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="download" onClick={accept}>
                Import this plan
              </Button>
              <Button {...sx(null, pcard.ftBtn)} onClick={discard}>
                Discard
              </Button>
            </div>
          </div>
          <div {...sx(null, cc.msgTime)}>
            Not quite right? Say what to change below and I will revise the whole plan.
          </div>
        </div>
      )}
    </Show>
  )
}
