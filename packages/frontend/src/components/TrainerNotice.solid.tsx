/** @jsxImportSource @solidjs/web */
// Home's one line about a trainer or gym: the newest thing waiting in Trainer & gym (a note, a
// suggestion, a new connection, a changed sharing), one tap away. A trainer gets a line to their
// dashboard when someone wants to connect. Nothing at all without TRAINERS on and a session.
import { createEffect, createMemo, createSignal, onSettled, Show } from 'solid-js'
import type { SharingInbox200 } from '../generated/models/sharingInbox200.ts'
import { nav } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { loadTrainerOverview } from '../data/trainer.solid.ts'
import { loadSharingInbox } from '../data/sharing.solid.ts'
import { showsDashboard, trainerRoles } from '../lib/trainer-core.ts'
import { noticeText } from '../lib/trainer-notice-text.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './TrainerNotice.styles.ts'
import Icon from './Icon.solid.tsx'

type Notice = {
  from?: { name?: string } | null
  kind?: string | null
  names?: string[] | null
  notice?: string | null
  status: string
  seen?: boolean | null
}
function isNotice(value: unknown): value is Notice {
  if (value === null || typeof value !== 'object') return false
  const { from, kind, names, notice, status, seen } = value as Record<string, unknown>
  return (
    typeof status === 'string' &&
    (from == null || (typeof from === 'object' && (!('name' in from) || typeof from.name === 'string'))) &&
    (kind == null || typeof kind === 'string') &&
    (names == null || (Array.isArray(names) && names.every((name) => typeof name === 'string'))) &&
    (notice == null || typeof notice === 'string') &&
    (seen == null || typeof seen === 'boolean')
  )
}

function lineFor(i: Notice) {
  const who = i.from?.name || ''
  if (i.kind === 'suggest') return `${who} has an idea for you`
  if (i.kind === 'comment') return `${who} left you a note`
  if (i.kind === 'offer') return `${i.names?.[0] || who} left ${i.names?.[1] || ''}`
  return noticeText(i.notice, i.names || []).title
}

export default function TrainerNotice() {
  const session = useStore.select((s) => s.config?.trainers?.on && s.user?.id)
  return (
    <Show when={session()} keyed>
      <NoticeButton />
    </Show>
  )
}

function NoticeButton() {
  const config = useStore.select((s) => s.config)
  const trainer = createMemo(() => !!trainerRoles(config()).trainer)
  const [box, setBox] = createSignal<SharingInbox200 | null>(null)
  const [reqs, setReqs] = createSignal(0)
  onSettled(() => {
    let live = true
    loadSharingInbox()
      .then((r) => {
        if (live) setBox(r)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  })
  createEffect(trainer, (on) => {
    setReqs(0)
    if (!on) return
    let live = true
    loadTrainerOverview()
      .then((r) => {
        if (live) setReqs(Array.isArray(r.requests) ? r.requests.length : 0)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  })
  const fresh = createMemo(() => {
    const items = box()?.items
    return (Array.isArray(items) ? items : []).filter(isNotice).filter((i) => i.status === 'open' && !i.seen)
  })
  const text = createMemo(() => {
    const [first, ...rest] = fresh()
    return first
      ? lineFor(first) + (rest.length ? ` and ${rest.length} more` : '')
      : `${reqs()} want to connect with you`
  })
  return (
    <Show when={fresh().length || (trainer() && reqs() && showsDashboard(config()))}>
      <button
        class={sx('tr-notice', styles.trNotice).class}
        onClick={() => nav(fresh().length ? '/settings/trainer' : '/trainer')}
      >
        <span class="tr-inbox-i" style={{ '--tint': fresh().length ? 'var(--indigo)' : 'var(--orange)' }}>
          <Icon name={fresh().length ? 'bell' : 'personCircle'} />
        </span>
        <span class={sx('tr-notice-t', styles.trNoticeT).class}>{text()}</span>
        <Icon name="chevronRight" class="tr-row-c" />
      </button>
    </Show>
  )
}
