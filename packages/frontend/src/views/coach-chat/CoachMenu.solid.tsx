/** @jsxImportSource @solidjs/web */
// The Coach's menu sheet (the header's More button).
import * as stylex from '@stylexjs/stylex'
import { For, untrack } from 'solid-js'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import { closeThenNav } from '../../lib/nav.ts'
import { openCoachSheet } from '../../components/coach/coach-sheet.solid.tsx'
import { Row } from '../../components/ui.solid.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { menuRows } from './coach-menu-rows.ts'
import type { CoachChatActions } from './create-coach-chat.solid.ts'

/** What the menu shows: the thread's state when it was opened. */
export interface CoachMenuProps {
  close: () => void
  S: ProfileState
  idle: boolean
  hasWorkout: boolean
  community: boolean
  chat: CoachChatActions
}

export default function CoachMenu(props: CoachMenuProps) {
  const rows = untrack(() => menuRows(props))
  return (
    <div {...stylex.attrs(cc.menu)}>
      <h3>Coach</h3>
      <div class="sect-b">
        <For each={rows}>
          {(r) => (
            <Row
              icon={r.icon}
              iconTint={r.tint}
              title={r.title}
              subtitle={r.subtitle}
              accessory="chevron"
              onClick={() => {
                if (r.to) return closeThenNav(props.close, r.to)
                props.close()
                r.run?.()
              }}
            />
          )}
        </For>
      </div>
      <div style={{ height: '10px' }} />
    </div>
  )
}

/** Opens the menu on the thread as it is now. */
export function coachMenu(chat: CoachChatActions, community: boolean) {
  const S = useStore.getState().S
  const idle = chat.idle()
  const hasWorkout = !!chat.lastWorkout()
  openCoachSheet((close) => (
    <CoachMenu close={close} S={S} idle={idle} hasWorkout={hasWorkout} community={community} chat={chat} />
  ))
}
