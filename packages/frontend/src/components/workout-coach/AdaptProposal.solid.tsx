/** @jsxImportSource @solidjs/web */
// The mid-workout proposal as tickable cards, in Solid (migration-plan.md, D6; was in
// WorkoutCoachSheet.tsx): in the sheet during the workout, and in the Coach's chat. Nothing changes
// until Apply; what Apply and Not now do is adapt-core.ts.
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { adaptFor, markAdaptStale, type AdaptProposal as AdaptProposalData } from '../../lib/coach-adapt.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { COACH_FIELDS } from '../coach/coach-fields.ts'
import { Button, Check } from '../ui.solid.ts'
import { adaptTitle, applyAdaptChanges, dismissAdapt } from './adapt-core.ts'

const toggled = (set: ReadonlySet<string>, id: string) => {
  const n = new Set(set)
  if (!n.delete(id)) n.add(id)
  return n
}

export default function AdaptProposal(props: { p: AdaptProposalData; onDone?: () => void }) {
  const S = createProfileView(
    useStore.select((s) => s.S),
    COACH_FIELDS.adapt,
  )
  const live = createMemo(() => !!adaptFor(S(), props.p))
  const marked = createMemo(() => markAdaptStale(S(), props.p))
  // Ticked to begin with: what fits when the cards first show.
  const [accepted, setAccepted] = createSignal<ReadonlySet<string>>(
    untrack(
      () =>
        new Set(
          marked()
            .filter((c) => !c.stale)
            .map((c) => c.id),
        ),
    ),
  )
  const ids = createMemo(() => [...accepted()].filter((id) => marked().some((c) => c.id === id && !c.stale)))

  const finish = () => {
    try {
      props.onDone?.()
    } catch {
      /* the sheet may be gone */
    }
  }
  const dismiss = () => {
    dismissAdapt(props.p)
    finish()
  }
  const apply = () => {
    if (!ids().length) return dismiss()
    applyAdaptChanges(props.p, ids(), marked())
    finish()
  }

  return (
    <div {...sx(null, pcard.card)}>
      <div {...sx(null, pcard.hd)}>
        <div {...sx(null, pcard.eyebrow)}>For this workout</div>
        <h2 {...sx(null, pcard.h)}>
          {marked().length === 1 ? `${marked().length} suggestion` : `${marked().length} suggestions`}
        </h2>
        <Show when={props.p.summary}>{(text) => <p {...sx(null, pcard.sum)}>{text()}</p>}</Show>
        <Show when={!live()}>
          <p {...sx(null, pcard.sum)} style={{ 'font-size': 'var(--fs-footnote)', color: 'var(--gold-ink)' }}>
            That workout is over, so these can’t be applied any more.
          </p>
        </Show>
      </div>
      <For each={marked()} keyed={(c) => c.id}>
        {(c) => (
          <div {...sx('pcard-chg', pcard.chg, c().stale && pcard.chgStale)}>
            <div {...sx(null, pcard.chgBody)}>
              <div {...sx(null, pcard.chgTitle)}>{adaptTitle(c())}</div>
              <div {...sx(null, pcard.chgWhy)}>{c().why}</div>
              <Show when={c().stale && live()}>
                <div {...sx(null, pcard.chgStaleNote)}>Your workout moved on, so this one no longer fits.</div>
              </Show>
            </div>
            <Show when={!c().stale}>
              <Check
                checked={accepted().has(c().id)}
                onChange={() => setAccepted((set) => toggled(set, c().id))}
                label={adaptTitle(c())}
              />
            </Show>
          </div>
        )}
      </For>
      <div {...sx(null, pcard.note)}>
        Logged sets and your routine stay as they are. The Coach is not a doctor or a physiotherapist. If something
        hurts, ask a professional.
      </div>
      <div {...sx(null, pcard.ft)}>
        <Show when={live()}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={apply} disabled={!ids().length}>
            {ids().length
              ? ids().length === 1
                ? `Apply ${ids().length} change`
                : `Apply ${ids().length} changes`
              : 'Apply nothing'}
          </Button>
        </Show>
        <Button {...sx(null, pcard.ftBtn)} onClick={dismiss}>
          {live() ? 'Not now' : 'Dismiss'}
        </Button>
      </div>
    </div>
  )
}
