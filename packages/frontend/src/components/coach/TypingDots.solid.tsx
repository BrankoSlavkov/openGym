/** @jsxImportSource @solidjs/web */
// The three dots of the Coach thinking, in its bubble (the chat and the mid-workout sheet).
import { sx } from '../../solid/sx.ts'
import { bubble } from '../../coach.styles.ts'

export default function TypingDots() {
  return (
    <div {...sx('typing', bubble.bub, bubble.coach, bubble.typing)}>
      <i {...sx(null, bubble.typingDot)} />
      <i {...sx(null, bubble.typingDot, bubble.typingDot2)} />
      <i {...sx(null, bubble.typingDot, bubble.typingDot3)} />
    </div>
  )
}
