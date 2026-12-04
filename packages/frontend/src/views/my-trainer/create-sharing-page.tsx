/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { createSignal, createEffect, onSettled, onCleanup, untrack } from 'solid-js'
import {
  readCodePreview,
  readInbox,
  readLog,
  readMember,
  readSharing,
  type Connection,
  type Inbox,
  type InboxItem,
  type MemberGym,
  type SharingLogRow,
  type SharingOverview,
  type UndoItem,
} from '../../components/trainer-types.ts'
import { useSearchParam } from '../../router/solid-location.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { sharingError } from '../../lib/sharing-core.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import {
  loadSharing,
  loadSharingInbox,
  loadSharingLog,
  loadSharingExport,
  loadGrantPreview,
  checkTrainerCode,
  updateGrant,
  disconnectGrant,
  leaveGym,
} from '../../data/sharing.solid.ts'
import { answerSharingItem, markSharingSeen, undoTrainerChange } from '../../data/trainer.solid.ts'
import TrainerMember from '../../components/TrainerMember.solid.tsx'
import type { ScopeMap } from './model.ts'
import { ConsentSheet } from './ConsentSheet.solid.tsx'
import { JoinGymSheet } from './JoinGymSheet.solid.tsx'

export function createSharingPage() {
  const unit = useStore.select((s) => (s.S.unit === 'lb' ? 'lb' : 'kg'))
  const lang = 'en' // the consent text shown, recorded with the grant
  const toast = useUI.getState().toast

  const codeParam = useSearchParam('code')
  const [d, setD] = createSignal<SharingOverview | null>(null)
  const [err, setErr] = createSignal<string | null>(null)
  const [log, setLog] = createSignal<SharingLogRow[] | null>(null)
  const [code, setCode] = createSignal(() => codeParam() || '')
  const [busy, setBusy] = createSignal(false)
  let autoChecked = false

  const [inbox, setInbox] = createSignal<Inbox | null>(null)
  let loadVersion = 0
  let active = true
  onCleanup(() => {
    active = false
  })
  const load = () => {
    if (!active) return
    const version = ++loadVersion
    const current = () => active && version === loadVersion
    loadSharing()
      .then((r) => {
        if (!current()) return
        setD(readSharing(r))
        setErr(null)
      })
      .catch((e) => {
        if (current()) setErr(sharingError(e))
      })
    loadSharingLog()
      .then((r) => {
        if (current()) setLog(readLog(r))
      })
      .catch(() => {
        if (current()) setLog([])
      })
    loadSharingInbox()
      .then((r) => {
        if (current()) setInbox(readInbox(r))
      })
      .catch(() => {
        if (current()) setInbox(null)
      })
  }
  onSettled(load)
  // Opening the page is reading it: the notice on Home goes away.
  createEffect(
    () => inbox()?.unseen,
    (unseen) => {
      if (unseen) void markSharingSeen({}).catch(() => {})
    },
  )
  const answer = (item: InboxItem, yes: boolean) => {
    const consent = d()?.consent
    const extra =
      item.kind === 'offer' && yes
        ? { consent: consent ? { v: consent.v, hash: consent.hash } : undefined, lang }
        : undefined
    answerSharingItem({ id: item.id, accept: yes, ...extra })
      .then((r) => {
        const paused = !!r.paused
        if (item.kind === 'suggest')
          toast(yes ? 'Done. It syncs to your devices in a moment.' : 'Turned down. No hard feelings.')
        if (item.kind === 'offer')
          toast(
            yes
              ? paused
                ? 'Kept. It starts once they may train privately here.'
                : 'Kept. Same sharing, no gym in between.'
              : 'Ended.',
          )
        load()
      })
      .catch((e) => {
        toast(trainerError(e))
        load()
      })
  }
  const undo = (u: UndoItem, force?: boolean): Promise<void> =>
    undoTrainerChange({ id: u.id, force: !!force })
      .then(() => {
        toast('Undone. Your devices catch up in a moment.')
        load()
      })
      .catch((e) => {
        if (e?.data?.code === 'changed-since') {
          confirmSheet({
            title: 'Undo anyway?',
            message: `You changed it yourself since. Undo puts it back the way it was before ${u.by?.name || 'your trainer'}.`,
            confirmText: 'Undo',
            onConfirm: () => undo(u, true),
          })
          return
        }
        toast(trainerError(e))
      })
  const preview = (c: Connection) =>
    loadGrantPreview(c.id)
      .then((p) => {
        if (!active) return
        const detail = readMember(p)
        return openSolidSheet(
          (close) => (
            <>
              <TrainerMember d={detail} preview />
              <Button onClick={close}>Close</Button>
            </>
          ),
          { wide: true },
        )
      })
      .catch((e) => toast(sharingError(e)))

  const check = (c?: string) => {
    const typed = (c ?? code()).trim()
    if (!typed) return
    setBusy(true)
    checkTrainerCode(typed)
      .then((raw) => {
        if (!active) return
        const preview = readCodePreview(raw)
        return openSolidSheet((close) =>
          preview.kind === 'gym' ? (
            <JoinGymSheet
              code={typed}
              preview={preview}
              lang={lang}
              close={close}
              done={() => {
                setCode('')
                load()
              }}
            />
          ) : (
            <ConsentSheet
              code={typed}
              preview={preview}
              lang={lang}
              close={close}
              done={() => {
                setCode('')
                load()
              }}
            />
          ),
        )
      })
      .catch((e) => toast(sharingError(e)))
      .finally(() => setBusy(false))
  }
  // Opened from a trainer's QR (#/settings/trainer?code=…): straight to the consent screen.
  createEffect(d, (overview) => {
    const initial = untrack(code)
    if (autoChecked || !initial || !overview) return
    autoChecked = true
    check(initial)
  })

  const change = (g: { id: string }, scopes: ScopeMap) => {
    const consent = d()?.consent
    if (!consent) return
    return updateGrant({ id: g.id, scopes, consent, lang })
      .then(() => {
        toast('Saved. It counts right away.')
        load()
      })
      .catch((e) => toast(sharingError(e)))
  }
  const disconnect = (g: Connection, name: string) =>
    confirmSheet({
      title: `Disconnect ${name}?`,
      message: `It stops the moment you tap. ${name} notices on the next reload.`,
      confirmText: 'Disconnect',
      danger: true,
      onConfirm: () =>
        disconnectGrant({ id: g.id })
          .then(() => {
            toast('Disconnected')
            load()
          })
          .catch((e) => toast(sharingError(e))),
    })
  const leave = (gym: MemberGym) =>
    confirmSheet({
      title: `Leave ${gym.name}?`,
      message: 'Your gym lead and the trainers of this gym stop seeing anything. Private trainers stay.',
      confirmText: 'Leave',
      danger: true,
      onConfirm: () =>
        leaveGym({ gymId: gym.id })
          .then(() => {
            toast(`You left ${gym.name}`)
            load()
          })
          .catch((e) => toast(sharingError(e))),
    })
  const download = () =>
    loadSharingExport()
      .then((r) => {
        const json = JSON.stringify(r, null, 2),
          name = 'opengym-sharing.json'

        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      })
      .catch((e) => toast(sharingError(e)))

  return {
    d,
    err,
    log,
    code,
    setCode,
    busy,
    inbox,
    unit,
    load,
    answer,
    undo,
    preview,
    check,
    change,
    disconnect,
    leave,
    download,
  }
}
