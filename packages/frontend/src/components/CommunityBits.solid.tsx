/** @jsxImportSource @solidjs/web */
// Where your exercise copy came from, plus tips people on this server shared about it.
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import * as stylex from '@stylexjs/stylex'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { isOn } from '../lib/modules.ts'
import { libraryOn, sharedDay, sharedError, sharedErrorFields } from '../lib/shared-library.ts'
import { originOf, originLine, applyImport, bylineOf } from '../lib/shared-items.ts'
import type { SharedItem } from '../generated/models/sharedItem.ts'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'

const styles = stylex.create({
  origin: { display: 'flex', alignItems: 'center', gap: 6, margin: '8px 2px' },
  tips: { display: 'grid', gap: 8 },
  tip: {
    backgroundColor: 'var(--surface-2)',
    borderRadius: 'var(--r-sm)',
    padding: '10px 12px',
    borderInlineStart: '3px solid var(--yellow)',
  },
  text: { margin: '0 0 6px', whiteSpace: 'pre-line', lineHeight: 'var(--lh-body)' },
  row: { gap: 8 },
})

export default function CommunityBits(props: { ex: { id: string; missing?: boolean } }) {
  const account = useStore.select((s) =>
    libraryOn(s.config, s.user) && isOn(s.S, 'community') ? (s.user?.id ?? null) : null,
  )
  const origin = createMemo(() => originOf(props.ex))
  const [tips, setTips] = createSignal<SharedItem[]>([])
  const request = createMemo(() => {
    const who = account()
    return who && props.ex.id && !props.ex.missing ? { who, id: props.ex.id } : null
  })
  createEffect(request, (key) => {
    setTips([])
    if (!key) return
    let live = true
    // The shared sheet chunk can load before Community is available on this profile.
    const read = async () => {
      const { listShared } = await import('../data/community.solid.ts')
      if (!live) return
      const r = await listShared({ type: 'tip', ex: key.id, sort: 'popular' })
      if (live) setTips((r.items || []).filter((i) => !i.mine).slice(0, 5))
    }
    void read().catch(() => {})
    return () => {
      live = false
    }
  })
  const pending = new Set<string>()
  const take = async (item: SharedItem) => {
    const who = account()
    if (!who || !item.id || pending.has(item.id)) return
    const id = item.id
    const exId = props.ex.id
    const toast = useUI.getState().toast
    pending.add(id)
    try {
      const { importShared } = await import('../data/community.solid.ts')
      if (account() !== who) return
      const res = await importShared(id)
      let msg = ''
      useStore.getState().update((s) => {
        msg = applyImport(s, res, { exId })
      })
      toast(msg)
    } catch (e) {
      toast(sharedError(sharedErrorFields(e)))
    } finally {
      pending.delete(id)
    }
  }
  return (
    <>
      <Show when={origin()}>
        {(from) => (
          <p {...sx('small dim', styles.origin)}>
            <Icon name="globe" /> {originLine(from(), sharedDay)}
          </p>
        )}
      </Show>
      <Show when={request() && tips().length > 0}>
        <h4 class="sec">Tips from your gym</h4>
        <div {...sx(null, styles.tips)}>
          <For each={tips()}>
            {(tip) => (
              <div {...sx(null, styles.tip)}>
                <p {...sx(null, styles.text)}>{typeof tip.payload?.text === 'string' ? tip.payload.text : null}</p>
                <div {...sx('row between', styles.row)}>
                  <span class="small dim">{bylineOf(tip, sharedDay)}</span>
                  <button type="button" class="chip nocap" onClick={() => void take(tip)}>
                    Add to my note
                  </button>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </>
  )
}
