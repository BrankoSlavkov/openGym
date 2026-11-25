import { estimateMs } from '../../lib/coach.ts'
import { sx } from '../../lib/sx.ts'
import { bubble } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { AppConfig } from './types.ts'

export default function Typing({
  S,
  kind,
  config,
}: {
  S: ProfileState
  kind: string | undefined
  config: AppConfig | null | undefined
}) {
  const ms = estimateMs(S)
  // "Local": the server's OpenAI-compatible endpoint — /api/config names the provider, and a
  // model on the owner's box is nothing like a cloud API.
  const local = config?.coach?.provider === 'compatible'
  let eta: string
  if (ms) {
    const min = Math.round(ms / 60000)
    eta = min < 1 ? 'Usually under a minute.' : `Usually about ${min} min.`
  } else {
    // Until a job has been measured, "a minute or two" is a cloud number — say nothing for a
    // local model rather than something wrong; the next line already warns it takes longer.
    eta = local ? '' : 'This usually takes a minute or two.'
  }
  const doing =
    kind === 'create'
      ? 'Building your plan…'
      : kind === 'debrief'
        ? 'Looking at that session…'
        : kind === 'ask'
          ? 'Thinking about your question…'
          : kind === 'adapt'
            ? 'Looking at your workout…'
            : 'Reading your training…'
  return (
    <div {...sx(null, cc.msg, cc.msgCoach)}>
      <div {...sx('typing', bubble.bub, bubble.coach, bubble.typing)}>
        <i {...sx(null, bubble.typingDot)} />
        <i {...sx(null, bubble.typingDot, bubble.typingDot2)} />
        <i {...sx(null, bubble.typingDot, bubble.typingDot3)} />
      </div>
      <div {...sx(null, cc.typingEta)}>
        {doing} {eta}
        {local ? ' ' + 'A local model can take longer.' : ''}
        {' ' + 'Feel free to leave, it keeps going.'}
      </div>
    </div>
  )
}
