import { fmtChatTimestamp } from '../../lib/format.ts'
import { sx } from '../../lib/sx.ts'
import { bubble } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import type { ReactNode } from 'react'

interface BubbleProps {
  role: string
  kind?: string
  at?: number
  children: ReactNode
}

export default function Bubble({ role, kind, at, children }: BubbleProps) {
  return (
    <div {...sx(null, cc.msg, role === 'user' ? cc.msgUser : cc.msgCoach)}>
      <div {...sx(null, bubble.bub, role === 'user' ? bubble.user : bubble.coach, kind === 'error' && bubble.err)}>
        {children}
      </div>
      {at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(at)}</div>}
    </div>
  )
}
