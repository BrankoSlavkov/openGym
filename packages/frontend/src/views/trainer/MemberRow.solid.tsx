/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../Trainer.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Trainer.styles.ts'
import { createMemo, onCleanup, For, Show } from 'solid-js'
import { type TrainerMemberRow, type WeekCount } from '../../components/trainer-types.ts'
import { Check } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Avatar } from '../../components/trainer-member/Avatar.solid.tsx'
import { FlagPill } from '../../components/trainer-member/FlagPill.solid.tsx'
import type { Openable } from './model.ts'
import { metaLine } from './model.ts'

// This week as dots: filled for a session done, a ring for a planned day still to come.
function WeekDots(props: { week: WeekCount | undefined }) {
  const total = createMemo(() => Math.min(7, Math.max(props.week?.planned || 0, props.week?.done || 0)))
  return (
    <Show when={!!total() && props.week}>
      {(week) => (
        <span
          class={sx('tr-dots', componentStyles.trDots).class}
          aria-label={`${week().done} of ${week().planned || week().done} this week`}
        >
          <For each={Array.from({ length: total() }, (_, i) => i)} keyed={false}>
            {(i) => <i class={{ on: i() < week().done }} />}
          </For>
        </span>
      )}
    </Show>
  )
}

export function MemberRow(props: {
  m: TrainerMemberRow
  today: string
  selecting: boolean
  picked: boolean
  onPick: (m: TrainerMemberRow, enter?: boolean) => void
  onOpen: (m: Openable) => void
  current: boolean
  showGym: boolean
}) {
  // The long press: its timer, or 'fired' once it chose the row.
  let hold: ReturnType<typeof setTimeout> | 'fired' | null = null
  const clearHold = () => {
    if (hold !== 'fired' && hold != null) clearTimeout(hold)
  }
  onCleanup(clearHold)
  const start = () => {
    clearHold()
    hold = setTimeout(() => {
      hold = 'fired'
      props.onPick(props.m, true)
    }, 450)
  }
  const end = () => {
    clearHold()
  }
  const click = () => {
    if (hold === 'fired') {
      hold = null
      return
    }
    if (props.selecting) props.onPick(props.m)
    else props.onOpen(props.m)
  }
  const flags = createMemo(() => props.m.summary?.flags || [])
  return (
    <div class={'tr-row' + (props.current ? ' cur' : '') + (props.m.paused ? ' paused' : '')}>
      <Show when={props.selecting}>
        <Check checked={props.picked} onChange={() => props.onPick(props.m)} label={`Select ${props.m.member.name}`} />
      </Show>
      <button
        class="tr-row-b"
        onClick={click}
        onPointerDown={start}
        onPointerUp={end}
        onPointerLeave={end}
        onContextMenu={(e) => {
          e.preventDefault()
          props.onPick(props.m, true)
        }}
        aria-current={props.current ? 'true' : undefined}
      >
        <Avatar id={props.m.member.id} name={props.m.member.name} />
        <span class={sx('tr-row-m', styles.trRowM).class}>
          <span class={sx('tr-row-t', styles.trRowT).class}>{props.m.member.name}</span>
          <span class={sx('tr-row-s', styles.trRowS).class}>
            {props.m.paused ? 'Paused for now. Nothing is shared while it is.' : metaLine(props.m.summary, props.today)}
            {props.showGym ? ' · ' + (props.m.gym ? props.m.gym.name : 'Private client') : ''}
          </span>
          <Show when={!props.m.paused && flags().length > 0}>
            <span class="tr-flags">
              <For each={flags().slice(0, 2)}>{(f) => <FlagPill f={f} exNames={props.m.exNames} />}</For>
              <Show when={flags().length > 2}>
                <span class="tr-pill more">+{flags().length - 2}</span>
              </Show>
            </span>
          </Show>
        </span>
        <Show when={!props.m.paused}>
          <WeekDots week={props.m.summary?.week} />
        </Show>
        <Show when={!props.selecting}>
          <Icon name="chevronRight" class="tr-row-c" />
        </Show>
      </button>
    </div>
  )
}
