import { useMemo, useState } from 'react'
import { fmtDate } from '../../lib/format.ts'
import { appendChat, markStale, applicable, applyChangeSet, recordDismissal } from '../../lib/coach.ts'
import { resolvePending } from '../../lib/coach-api.ts'
import { confirmSheet } from '../../sheets.tsx'
import { requestErrorText } from '../../lib/request-error.ts'
import { activeProfile } from '../../lib/equipment.ts'
import { NotHereButton } from '../../components/MachinePicker.tsx'
import { Button, Check } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { exOfAfter } from './proposal-data.ts'
import Insights from './Insights.tsx'
import ChangeRow from './ChangeRow.tsx'
import Notes from './Notes.tsx'
import type { CardProps } from './types.ts'

/* ---------------------------------- a review ---------------------------------- */

export default function ReviewCard({ p, S, update, toast, refresh }: CardProps) {
  const marked = useMemo(() => markStale(p, S), [p, S])
  const usable = applicable(marked)
  const [accepted, setAccepted] = useState(() => new Set(usable.map((c) => c.id)))
  const toggle = (id: string) =>
    setAccepted((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const apply = () => {
    const ids = [...accepted].filter((id) => usable.some((c) => c.id === id))
    if (!ids.length) {
      discard()
      return
    }
    try {
      update((s) => {
        const res = applyChangeSet(s, marked, ids)
        appendChat(s, {
          role: 'coach',
          kind: 'applied',
          ref: res.logId,
          text:
            ids.length === 1
              ? `Applied ${ids.length} change to your plan.`
              : `Applied ${ids.length} changes to your plan.`,
        })
      })
      resolvePending({
        accepted: ids,
        rejected: (marked.changes || []).filter((c) => !ids.includes(c.id)).map((c) => c.id),
      }).catch(() => {})
      toast(ids.length === 1 ? `${ids.length} change applied` : `${ids.length} changes applied`)
      refresh()
    } catch (e) {
      toast(requestErrorText(e, {}, 'Could not apply those changes'))
    }
  }
  const discard = () =>
    confirmSheet({
      title: 'Dismiss these suggestions?',
      message: 'Nothing changes, and the Coach will remember you turned these down.',
      confirmText: 'Dismiss',
      danger: true,
      onConfirm: () => {
        update((s) => {
          const ref = recordDismissal(s, marked)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Got it. I won’t suggest these again without new evidence.',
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
          <div {...sx(null, pcard.eyebrow)}>Suggestions</div>
          <h2 {...sx(null, pcard.h)}>
            {marked.changes.length === 1
              ? `${marked.changes.length} suggestion`
              : `${marked.changes.length} suggestions`}
          </h2>
          {!!marked.summary && <p {...sx(null, pcard.sum)}>{marked.summary}</p>}
          {!!marked.evidence?.sessions && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)' }}>
              {`Based on your last ${marked.evidence.sessions} sessions`}
              {marked.evidence.from ? ` · ${fmtDate(marked.evidence.from)} – ${fmtDate(marked.evidence.to)}` : ''}
            </p>
          )}
          {marked.planMoved && (
            <p {...sx(null, pcard.sum)} style={{ fontSize: 'var(--fs-footnote)', color: 'var(--yellow)' }}>
              Your plan changed since the Coach looked at it. Suggestions that no longer match are greyed out. Ask for a
              fresh review to see them again.
            </p>
          )}
        </div>

        <Insights S={S} window={marked.evidence} />

        {(marked.changes || []).map((c) => {
          const stale = c.status === 'stale'
          return (
            <ChangeRow key={c.id} c={c} S={S} stale={stale}>
              {/* A machine the gym does not have (#923): one tap takes it off the gym's list and this suggestion with it. */}
              {!stale && (c.type === 'add-exercise' || c.type === 'swap-exercise') && (
                <NotHereButton
                  profile={activeProfile(S)}
                  ex={exOfAfter(c)}
                  onDone={() => {
                    if (accepted.has(c.id)) toggle(c.id)
                  }}
                />
              )}
              {!stale && <Check checked={accepted.has(c.id)} onChange={() => toggle(c.id)} />}
            </ChangeRow>
          )
        })}

        <Notes notes={marked.notes} />

        <div {...sx(null, pcard.note)}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={apply}>
            {accepted.size
              ? accepted.size === 1
                ? `Apply ${accepted.size} change`
                : `Apply ${accepted.size} changes`
              : 'Apply nothing'}
          </Button>
          <Button {...sx(null, pcard.ftBtn)} onClick={discard}>
            Dismiss all
          </Button>
        </div>
      </div>
    </div>
  )
}
