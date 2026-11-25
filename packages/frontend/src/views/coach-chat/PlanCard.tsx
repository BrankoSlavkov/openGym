import { useMemo, useState } from 'react'
import { weekStartOf } from '../../lib/format.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { scheduleModeOf } from '../../lib/rotation.ts'
import { appendChat, applyCreatedPlan, recordDismissal } from '../../lib/coach.ts'
import { resolvePending } from '../../lib/coach-api.ts'
import { confirmSheet } from '../../sheets.tsx'
import { requestErrorText } from '../../lib/request-error.ts'
import Icon from '../../components/Icon.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { Button, Switch } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { strOf } from './proposal-data.ts'
import WeekStrip from './WeekStrip.tsx'
import RoutineBlock from './RoutineBlock.tsx'
import type { NavigateFn } from '../../router/hooks.tsx'
import type { CardProps } from './types.ts'

/* ---------------------------------- the plan ---------------------------------- */

export default function PlanCard({ p, S, update, toast, nav: _nav, refresh }: CardProps & { nav: NavigateFn }) {
  const b = p.bundle
  const [tab, setTab] = useState(0)
  const weekDays = useMemo(() => new Set(Object.keys(b?.week || {}).map(Number)), [b])
  // Routines asked for in the chat ("make me 3 routines") come with no week. Switched on, an empty
  // week replaced yours with rest days, so there is nothing to switch then. A rotation still takes them.
  const inRotation = scheduleModeOf(S) === 'rotation'
  const canSchedule = inRotation || weekDays.size > 0
  const [schedule, setSchedule] = useState(canSchedule)
  if (!b) return null
  const plan = { ...p, bundle: b }
  const r = b.routines[Math.min(tab, b.routines.length - 1)]

  const accept = () => {
    try {
      let n = 0
      update((s) => {
        const res = applyCreatedPlan(s, plan, { schedule: schedule && canSchedule })
        // `res.routines` is a count (plan-share.ts mergePlan), so `.length` on it was always undefined
        // and this always read the plan's own routine count; kept as it was.
        n = b.routines.length
        appendChat(s, {
          role: 'coach',
          kind: 'applied',
          ref: res.logId,
          text: res.rotation
            ? `Imported! ${n} routines are in your plan and your rotation starts over with them. See you at the next session.`
            : schedule && canSchedule
              ? `Imported! ${n} routines are in your plan and your week is set. See you at the next session.`
              : `Imported! ${n} routines are in your plan. Your week is unchanged; schedule them whenever you like.`,
        })
      })
      resolvePending({ accepted: ['plan'] }).catch(() => {})
      toast('Your plan is live')
      refresh()
    } catch (e) {
      toast(requestErrorText(e, {}, 'That proposal can’t be read.'))
    }
  }
  const discard = () =>
    confirmSheet({
      title: 'Discard this plan?',
      message: 'Nothing is saved, and you can ask again anytime.',
      confirmText: 'Discard',
      danger: true,
      onConfirm: () => {
        update((s) => {
          const ref = recordDismissal(s, p)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Discarded. Tell me what was off and I will build a different one.',
          })
        })
        resolvePending({ dismissed: true }).catch(() => {})
        refresh()
      },
    })

  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>{(p.iteration ?? 0) > 1 ? `Revision ${p.iteration}` : 'Your plan'}</div>
          <h2 {...sx(null, pcard.h)}>{b.name || 'Coach plan'}</h2>
          {!!b.summary && <p {...sx(null, pcard.sum)}>{b.summary}</p>}
          {!!b.basedOn && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
              {strOf(b.basedOn)}
            </p>
          )}
        </div>

        <WeekStrip days={weekDays} ws={weekStartOf(S)} />

        {b.routines.length > 1 && (
          <div {...sx(null, pcard.tabs)}>
            {b.routines.map((x, i) => (
              <button
                key={x.id || i}
                {...sx(['pcard-tab', i === tab && 'on'], pcard.tab, i === tab && pcard.tabOn)}
                onClick={() => setTab(i)}
              >
                <Icon name={glyphOf(x.emoji)} />
                {x.name}
              </button>
            ))}
          </div>
        )}

        {r && <RoutineBlock r={r} unit={S.unit} speedUnit={speedUnitOf(S)} />}

        {canSchedule && (
          <div {...sx(null, pcard.row)}>
            {/* In rotation mode the plan goes into the loop, which is what Home reads (#778). */}
            {inRotation ? (
              <span className="lrow-m">
                <span className="lrow-t">Use this plan in your rotation</span>
                <span className="lrow-s">
                  Replaces the sessions in your rotation and starts it over with the first one.
                </span>
              </span>
            ) : (
              <span className="lrow-m">
                <span className="lrow-t">Use this weekly schedule</span>
                <span className="lrow-s">
                  Replaces your current week. Days this plan leaves empty become rest days.
                </span>
              </span>
            )}
            <Switch checked={schedule} onChange={setSchedule} />
          </div>
        )}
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
      <div {...sx(null, cc.msgTime)}>Not quite right? Say what to change below and I will revise the whole plan.</div>
    </div>
  )
}
