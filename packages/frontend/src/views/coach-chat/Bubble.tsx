/** @jsxImportSource @solidjs/web */
import { Show, type Element as SolidElement } from 'solid-js'
import { fmtChatTimestamp } from '../../lib/format.ts'
import { sx } from '../../solid/sx.ts'
import { bubble } from '../../coach.styles.ts'
import { styles as cc } from '../CoachChat.styles.ts'

export default function Bubble(props: { role: string; kind?: string; at?: number; children: SolidElement }) {
  const user = () => props.role === 'user'
  return (
    <div {...sx(null, cc.msg, user() ? cc.msgUser : cc.msgCoach)}>
      <div {...sx(null, bubble.bub, user() ? bubble.user : bubble.coach, props.kind === 'error' && bubble.err)}>
        {props.children}
      </div>
      <Show when={props.at}>{(at) => <div {...sx(null, cc.msgTime)}>{fmtChatTimestamp(at())}</div>}</Show>
    </div>
  )
}
