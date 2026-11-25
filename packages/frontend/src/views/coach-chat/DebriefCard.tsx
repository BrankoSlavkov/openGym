import { appendChat, recordDebrief } from '../../lib/coach.ts'
import { resolvePending } from '../../lib/coach-api.ts'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { debriefWorkoutOf } from './proposal-data.ts'
import DebriefBody from './DebriefBody.tsx'
import type { CardProps } from './types.ts'

export default function DebriefCard({ p, S, update, toast, refresh }: CardProps) {
  const done = () => {
    update((s) => {
      const ref = recordDebrief(s, p)
      appendChat(s, { role: 'coach', kind: 'debrief', ref, text: '' })
    })
    resolvePending({ accepted: ['debrief'] }).catch(() => {})
    toast('Kept in your Coach history')
    refresh()
  }
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)} style={{ maxWidth: '100%', width: '100%' }}>
      <div {...sx(null, pcard.card)}>
        <div {...sx(null, pcard.hd)}>
          <div {...sx(null, pcard.eyebrow)}>Workout debrief</div>
          <h2 {...sx(null, pcard.h)}>{debriefWorkoutOf(p.workout).name || 'Your last workout'}</h2>
          {!!p.summary && <p {...sx(null, pcard.sum)}>{p.summary}</p>}
        </div>
        <DebriefBody p={p} S={S} />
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
