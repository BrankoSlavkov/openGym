import { fmtChatTimestamp } from '../../lib/format.ts'
import { profileLines, logEntry } from '../../lib/coach.ts'
import { ActionCards, Sources } from '../../components/CoachActions.tsx'
import { sx } from '../../lib/sx.ts'
import { bubble } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import Bubble from './Bubble.tsx'
import Recap from './Recap.tsx'
import type { CoachChatLine, CoachProfile } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { OpenSheet } from './types.ts'

interface MessageProps {
  m: CoachChatLine
  S: ProfileState
  profile: CoachProfile | null | undefined
  openSheet: OpenSheet
}

export default function Message({ m, S, profile, openSheet }: MessageProps) {
  if (m.kind === 'intake') {
    const lines = profileLines(profile)
    return (
      <Bubble role="user" at={m.at}>
        Here is what I am working with:
        <ul {...sx(null, bubble.list)}>
          {lines.map((l, i) => (
            <li key={i} {...sx(null, bubble.item)}>
              {l}
            </li>
          ))}
        </ul>
      </Bubble>
    )
  }
  if (m.kind === 'applied' || m.kind === 'dismissed' || m.kind === 'debrief') {
    const entry = m.ref ? logEntry(S, m.ref) : null
    return (
      <div {...sx(null, cc.msg, cc.msgCoach)} style={entry ? { maxWidth: '100%', width: '100%' } : undefined}>
        {!!m.text && <div {...sx(null, bubble.bub, bubble.coach)}>{m.text}</div>}
        {entry && <Recap entry={entry} S={S} openSheet={openSheet} />}
        {m.at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(m.at)}</div>}
      </div>
    )
  }
  if (m.kind === 'text' && m.role === 'coach' && (m.actions?.length || m.sources?.length)) {
    return (
      <div
        {...sx(null, cc.msg, cc.msgCoach)}
        style={m.actions?.length ? { maxWidth: '100%', width: '100%' } : undefined}
      >
        <div {...sx(null, bubble.bub, bubble.coach)}>{m.text}</div>
        <ActionCards actions={m.actions} />
        <Sources list={m.sources} />
        {m.at && <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(m.at)}</div>}
      </div>
    )
  }
  if (m.kind === 'reverted' || m.kind === 'nochange' || m.kind === 'error' || m.kind === 'text') {
    return (
      <Bubble role={m.role} kind={m.kind} at={m.at}>
        {m.text}
      </Bubble>
    )
  }
  return null
}
