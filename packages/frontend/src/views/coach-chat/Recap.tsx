/** @jsxImportSource @solidjs/web */
// A decided proposal, folded: one line of what it was and what you did, and a way back in.
import { createMemo, For, Show } from 'solid-js'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { changeTitle } from '../../lib/coach.ts'
import type { CoachLogEntry } from '../../lib/domain-types.ts'
import { openCoachSheet } from '../../components/coach/coach-sheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard, recapState as badge } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { kindLabel, recapState, recapTitle } from './log-words.ts'
import { logViewOf } from './proposal-data.ts'
import ProposalDetail from './ProposalDetail.solid.tsx'

export default function Recap(props: { entry: CoachLogEntry; S: ProfileState }) {
  const entry = createMemo(() => logViewOf(props.entry))
  const decisions = createMemo(() => entry().decisions)
  const shown = createMemo(() => decisions().slice(0, 4))
  const state = createMemo(() => recapState(entry()))
  // As it was when it was opened: the sheet does not follow later edits.
  const open = () => {
    const logged = props.entry
    const S = useStore.getState().S
    openCoachSheet(() => <ProposalDetail entry={logged} S={S} />)
  }
  return (
    <button {...sx('recap', cc.recap)} onClick={open}>
      <div {...sx(null, cc.recapTop)}>
        <span {...sx(null, pcard.eyebrow, cc.recapEyebrow)}>{kindLabel(entry().kind)}</span>
        <Show when={state()}>{(s) => <span {...sx(null, badge.base, badge[s().cls])}>{s().text}</span>}</Show>
      </div>
      <div {...sx(null, cc.recapTitle)}>{recapTitle(entry())}</div>
      <Show when={entry().summary}>{(text) => <div {...sx(null, cc.recapSum)}>{text()}</div>}</Show>
      <Show when={entry().kind === 'review' && decisions().length}>
        <div {...sx(null, cc.recapChips)}>
          <For each={shown()} keyed={(d) => d.id}>
            {(d) => {
              const yes = () => d().status === 'accepted'
              return (
                <span {...sx(['recap-chip', yes() ? 'yes' : 'no'], cc.recapChip, !yes() && cc.recapChipNo)}>
                  <Icon
                    name={yes() ? 'check' : 'xmark'}
                    {...sx(null, cc.recapChipIcon, yes() ? cc.recapChipIconYes : cc.recapChipIconNo)}
                  />
                  {changeTitle(d(), props.S)}
                </span>
              )
            }}
          </For>
          <Show when={decisions().length > 4}>
            <span {...sx('recap-chip', cc.recapChip)}>+{decisions().length - 4}</span>
          </Show>
        </div>
      </Show>
      <div {...sx(null, cc.recapMore)}>
        Show everything
        <Icon name="chevronRight" {...sx(null, cc.recapMoreIcon)} />
      </div>
    </button>
  )
}
