/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, For, runWithOwner, Show } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type { SharedItem } from '../../generated/models/index.ts'
import { listShared } from '../../data/community.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { libraryOf } from '../../lib/shared-library.ts'
import { browseTypes, ownItems, TYPE, type OwnItem } from '../../lib/shared-items.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { exOr } from '../../lib/exercises.ts'
import Button from '../../components/Button.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { isListType, isStillShared, metaOf } from './community-model.ts'
import ConsentSheet from './ConsentSheet.solid.tsx'

export default function ShareSheet(props: { type: string; close: () => void; onShared?: () => void }) {
  const S = useStore.select((s) => s.S)
  const lib = useStore.select((s) => libraryOf(s.config))
  const tabs = createMemo(() => browseTypes(lib()))
  const [kind, setKind] = createSignal(() => (TYPE[props.type] ? props.type : tabs()[0]?.id))
  const [shared, setShared] = createSignal<SharedItem[] | null>(null)
  createEffect(kind, (type) => {
    let live = true
    setShared(null)
    const params = { type: isListType(type) ? type : undefined, mine: '1' }
    void runWithOwner(null, () => {
      revalidate(listShared.keyFor(params))
      return listShared(params)
    })
      .then((r) => {
        if (live) setShared(r.items ?? null)
      })
      .catch(() => {
        if (live) setShared([])
      })
    return () => {
      live = false
    }
  })
  const items = createMemo(() => ownItems(S(), kind() ?? ''))
  const liveSrc = createMemo(
    () =>
      new Set(
        shared()
          ?.filter(isStillShared)
          .map((i) => i.src),
      ),
  )
  const pick = (it: OwnItem) => {
    const type = kind() ?? ''
    openSolidSheet((close) => (
      <ConsentSheet
        type={type}
        it={it}
        close={close}
        done={() => {
          close()
          props.close()
          props.onShared?.()
        }}
      />
    ))
  }
  const meta = createMemo(() => metaOf(kind()))
  return (
    <div {...sx(null, x.sheet)}>
      <h3 {...sx(null, x.h3)}>Share one of yours</h3>
      <p class="small dim">Nothing is shared until you pick it and say yes. You decide for each one.</p>
      <div {...sx('chips', x.tabs)}>
        <For each={tabs()}>
          {(tab) => (
            <button
              type="button"
              class={['chip nocap ichip', { on: kind() === tab.id }]}
              aria-pressed={kind() === tab.id ? 'true' : 'false'}
              onClick={() => setKind(tab.id)}
            >
              <Icon name={tab.icon} {...sx(null, x.tabIcon)} />
              {tab.label}
            </button>
          )}
        </For>
      </div>
      <div {...sx(null, x.own)}>
        <For each={items()}>
          {(it) => (
            <div {...sx(null, x.ownRow)}>
              <span {...sx(null, x.pre, x.preSm)} style={{ color: meta()?.tint }}>
                <Icon name={meta()?.icon ?? ''} />
              </span>
              <span {...sx('grow', x.ownTitle)}>
                {it.title || (it.exId ? exerciseNameFor(exOr(it.exId)) : meta()?.one)}
              </span>
              <Show
                when={liveSrc().has(it.src)}
                fallback={
                  <Button size="sm" variant="tinted" disabled={shared() === null} onClick={() => pick(it)}>
                    Share
                  </Button>
                }
              >
                <span class="tag acc">
                  <Icon name="check" /> Shared
                </span>
              </Show>
            </div>
          )}
        </For>
        <Show when={!items().length}>
          <p {...sx('small dim', x.ownEmpty)}>
            Nothing of yours to share here yet. Things you took from the community are not yours to share again.
          </p>
        </Show>
      </div>
      <Button variant="ghost" onClick={() => props.close()}>
        Done
      </Button>
    </div>
  )
}
