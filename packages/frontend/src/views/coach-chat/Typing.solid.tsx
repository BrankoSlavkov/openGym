/** @jsxImportSource @solidjs/web */
// The typing bubble while a job runs, with how long it usually takes.
import { useStore } from '../../store/useStore.ts'
import { estimateMs } from '../../lib/coach.ts'
import TypingDots from '../../components/coach/TypingDots.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'

const DOING: Record<string, string | undefined> = {
  create: 'Building your plan…',
  debrief: 'Looking at that session…',
  ask: 'Thinking about your question…',
  adapt: 'Looking at your workout…',
}

export default function Typing(props: { kind: string | undefined }) {
  const ms = useStore.select((s) => estimateMs(s.S))
  // "Local": the server's OpenAI-compatible endpoint. /api/config names the provider, and a
  // model on the owner's box is nothing like a cloud API.
  const local = useStore.select((s) => s.config?.coach?.provider === 'compatible')
  const eta = () => {
    const known = ms()
    if (known) {
      const min = Math.round(known / 60000)
      return min < 1 ? 'Usually under a minute.' : `Usually about ${min} min.`
    }
    // Until a job has been measured, "a minute or two" is a cloud number: say nothing for a
    // local model rather than something wrong; the next line already warns it takes longer.
    return local() ? '' : 'This usually takes a minute or two.'
  }
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)}>
      <TypingDots />
      <div {...sx(null, cc.typingEta)}>
        {DOING[props.kind ?? ''] ?? 'Reading your training…'} {eta()}
        {local() ? ' A local model can take longer.' : ''}
        {' Feel free to leave, it keeps going.'}
      </div>
    </div>
  )
}
