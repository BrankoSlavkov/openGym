/** @jsxImportSource @solidjs/web */
/* ---------------------------------- a review ---------------------------------- */
// The suggestions, ticked to begin with where they still fit the plan; only the ticked ones are
// applied, and only by Apply.
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { appendChat, markStale, applicable, applyChangeSet, recordDismissal } from '../../lib/coach.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { activeProfile } from '../../lib/equipment.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { COACH_FIELDS } from '../../components/coach/coach-fields.ts'
import { resolvePending } from '../../components/coach/coach-requests.ts'
import NotHereButton from '../../components/NotHereButton.solid.tsx'
import { coachConfirm } from '../../components/coach/coach-sheet.solid.tsx'
import { Button, Check } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import ChangeRow from './ChangeRow.solid.tsx'
import EvidenceLine from './EvidenceLine.solid.tsx'
import Insights from './Insights.solid.tsx'
import { suggestions } from './log-words.ts'
import Notes from './Notes.solid.tsx'
import { exOfAfter } from './proposal-data.ts'
import type { CardProps } from './types.ts'
import { WIDE } from './wide.ts'

export default function ReviewCard(props: CardProps) {
  const plan = createProfileView(() => props.S, COACH_FIELDS.plan)
  const marked = createMemo(() => markStale(props.p, plan()))
  const usable = createMemo(() => applicable(marked()))
  const gym = createMemo(() => activeProfile(props.S))
  const [accepted, setAccepted] = createSignal<ReadonlySet<string>>(untrack(() => new Set(usable().map((c) => c.id))))
  const toggle = (id: string) =>
    setAccepted((set) => {
      const n = new Set(set)
      if (!n.delete(id)) n.add(id)
      return n
    })

  const apply = () => {
    const proposal = marked()
    const ids = [...accepted()].filter((id) => usable().some((c) => c.id === id))
    if (!ids.length) {
      discard()
      return
    }
    try {
      useStore.getState().update((s) => {
        const res = applyChangeSet(s, proposal, ids)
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
        rejected: (proposal.changes || []).filter((c) => !ids.includes(c.id)).map((c) => c.id),
      }).catch(() => {})
      useUI.getState().toast(ids.length === 1 ? `${ids.length} change applied` : `${ids.length} changes applied`)
      void props.refresh()
    } catch (e) {
      useUI.getState().toast(requestErrorText(e, {}, 'Could not apply those changes'))
    }
  }
  const discard = () => {
    const proposal = marked()
    coachConfirm({
      title: 'Dismiss these suggestions?',
      message: 'Nothing changes, and the Coach will remember you turned these down.',
      confirmText: 'Dismiss',
      danger: true,
      onConfirm: () => {
        useStore.getState().update((s) => {
          const ref = recordDismissal(s, proposal)
          appendChat(s, {
            role: 'coach',
            kind: 'dismissed',
            ref,
            text: 'Got it. I won’t suggest these again without new evidence.',
          })
        })
        resolvePending({ dismissed: true }).catch(() => {})
        void props.refresh()
      },
    })
  }

  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={WIDE}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>Suggestions</div>
          <h2 {...sx(null, pcard.h)}>{suggestions(marked().changes.length)}</h2>
          <Show when={marked().summary}>{(text) => <p {...sx(null, pcard.sum)}>{text()}</p>}</Show>
          <EvidenceLine evidence={marked().evidence} />
          <Show when={marked().planMoved}>
            <p {...sx(null, pcard.sum)} style={{ 'font-size': 'var(--fs-footnote)', color: 'var(--yellow)' }}>
              Your plan changed since the Coach looked at it. Suggestions that no longer match are greyed out. Ask for a
              fresh review to see them again.
            </p>
          </Show>
        </div>

        <Insights S={props.S} window={marked().evidence} />

        <For each={marked().changes} keyed={(c) => c.id}>
          {(c) => {
            const stale = () => c().status === 'stale'
            return (
              <ChangeRow c={c()} S={plan()} stale={stale()}>
                {/* A machine the gym does not have (#923): one tap takes it off the gym's list and this suggestion with it. */}
                <Show when={!stale() && (c().type === 'add-exercise' || c().type === 'swap-exercise')}>
                  <NotHereButton
                    profile={gym()}
                    ex={exOfAfter(c())}
                    onDone={() => {
                      if (accepted().has(c().id)) toggle(c().id)
                    }}
                  />
                </Show>
                <Show when={!stale()}>
                  <Check checked={accepted().has(c().id)} onChange={() => toggle(c().id)} />
                </Show>
              </ChangeRow>
            )
          }}
        </For>

        <Notes notes={marked().notes} />

        <div {...sx(null, pcard.note)}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={apply}>
            {accepted().size
              ? accepted().size === 1
                ? `Apply ${accepted().size} change`
                : `Apply ${accepted().size} changes`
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
