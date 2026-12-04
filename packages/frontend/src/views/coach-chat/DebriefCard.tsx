/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { appendChat, recordDebrief } from '../../lib/coach.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { resolvePending } from '../../components/coach/coach-requests.ts'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { debriefWorkoutOf } from './proposal-data.ts'
import DebriefBody from './DebriefBody.solid.tsx'
import type { CardProps } from './types.ts'
import { WIDE } from './wide.ts'

export default function DebriefCard(props: CardProps) {
  const done = () => {
    const p = props.p
    useStore.getState().update((s) => {
      const ref = recordDebrief(s, p)
      appendChat(s, { role: 'coach', kind: 'debrief', ref, text: '' })
    })
    resolvePending({ accepted: ['debrief'] }).catch(() => {})
    useUI.getState().toast('Kept in your Coach history')
    void props.refresh()
  }
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={WIDE}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>Workout debrief</div>
          <h2 {...sx(null, pcard.h)}>{debriefWorkoutOf(props.p.workout).name || 'Your last workout'}</h2>
          <Show when={props.p.summary}>{(text) => <p {...sx(null, pcard.sum)}>{text()}</p>}</Show>
        </div>
        <DebriefBody p={props.p} S={props.S} />
        <div {...sx(null, pcard.ft)}>
          <Button {...sx(null, pcard.ftBtn)} variant="primary" icon="check" onClick={done}>
            Got it
          </Button>
        </div>
      </div>
      <div {...sx(null, cc.msgTime)}>Want changes to the plan from this? Ask for a review below.</div>
    </div>
  )
}
