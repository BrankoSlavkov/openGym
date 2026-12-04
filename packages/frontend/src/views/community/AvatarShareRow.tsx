/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, onCleanup, runWithOwner, Show } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import { listShared, withdrawShared } from '../../data/community.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { type libraryOf, sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import Button from '../../components/Button.solid.tsx'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import ConsentSheet from './ConsentSheet.solid.tsx'
import Face from './Face.solid.tsx'

export default function AvatarShareRow(props: { lib: ReturnType<typeof libraryOf> }) {
  const pic = useStore.select((s) => s.S.avatar?.m)
  const user = useStore.select((s) => s.user)
  const hash = () => {
    const types = props.lib?.types
    return Array.isArray(types) && types.includes('avatar') ? pic()?.hash : undefined
  }
  const key = createMemo(() => (hash() && user()?.id ? `${user()?.id}:${hash()}` : undefined))
  const [item, setItem] = createSignal<SharedItem | null>()
  const [busy, setBusy] = createSignal(false)
  const sharedNow = createMemo(() => !!item() && item()?.media?.[0] === hash())
  let sequence = 0
  onCleanup(() => {
    ++sequence
  })

  const load = (afterPublish = false) => {
    const request = ++sequence
    return runWithOwner(null, () => listShared({ type: 'avatar', mine: '1' }))
      .then((r) => {
        if (request !== sequence) return
        setItem(
          r.items?.find((i) =>
            afterPublish ? i.status !== 'withdrawn' : i.status === 'live' || i.status === 'pending',
          ) ?? null,
        )
      })
      .catch(() => {
        if (request === sequence && !afterPublish) setItem(null)
      })
  }
  createEffect(key, (current) => {
    setItem(undefined)
    if (current) void load()
    return () => {
      ++sequence
    }
  })

  const flip = async () => {
    if (busy()) return
    const current = item()
    const picture = pic()
    if (!picture) return
    const toast = useUI.getState().toast
    if (current && sharedNow()) {
      setBusy(true)
      const request = ++sequence
      try {
        await withdrawShared(current.id ?? '')
        if (request === sequence) setItem(null)
        toast('Your picture is not shown any more.')
      } catch (e) {
        toast(sharedError(sharedErrorFields(e)))
      } finally {
        setBusy(false)
      }
      return
    }
    openSolidSheet((close) => (
      <ConsentSheet
        type="avatar"
        it={{ src: 'avatar', title: 'Profile picture', payload: { m: picture } }}
        close={close}
        done={() => {
          close()
          if (hash() === picture.hash) void load(true)
        }}
      />
    ))
  }
  return (
    <Show when={hash() && item() !== undefined}>
      <div {...sx(null, x.avatar)}>
        <Face by={{ name: user()?.name, avatar: sharedNow() ? hash() : null }} size={32} />
        <span class="grow">Show your picture next to your name on things you share?</span>
        <Button size="sm" {...sx(null, x.nowrap)} variant={sharedNow() ? 'plain' : 'tinted'} onClick={flip}>
          {sharedNow() ? 'Hide it' : 'Show it'}
        </Button>
      </div>
    </Show>
  )
}
