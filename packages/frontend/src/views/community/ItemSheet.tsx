/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, Match, runWithOwner, Show, Switch } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import { editShared, getShared, withdrawShared } from '../../data/community.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { newerThanCopy, ownItems } from '../../lib/shared-items.ts'
import { sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import Button from '../../components/Button.solid.tsx'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x, statusStyle } from '../Community.styles.ts'
import { isStillShared, metaOf, statusWords } from './community-model.ts'
import { createTakeShared } from './create-take-shared.solid.ts'
import Preview from './Preview.solid.tsx'
import Byline from './Byline.solid.tsx'
import Detail from './Detail.solid.tsx'
import ReportSheet from './ReportSheet.solid.tsx'

export default function ItemSheet(props: { first: SharedItem; close: () => void; onChanged?: () => void }) {
  const [item, setItem] = createSignal(() => props.first)
  const S = useStore.select((s) => s.S)
  const meta = createMemo(() => metaOf(item().type))
  let edited = false
  createEffect(
    () => props.first.id,
    (id) => {
      if (!id) return
      let live = true
      void runWithOwner(null, () => getShared(id))
        .then((r) => {
          if (live && !edited && r.item) setItem(r.item)
        })
        .catch(() => {})
      return () => {
        live = false
      }
    },
  )
  const [busy, take] = createTakeShared(item, (taken) => {
    props.close()
    if (taken.type !== 'tip') props.onChanged?.()
  })
  const own = createMemo(() => {
    const { mine, src, type } = item()
    return mine && src ? ownItems(S(), type ?? '').find((x) => x.src === src) : undefined
  })
  const newer = createMemo(() => newerThanCopy(S(), item()))
  const changed = createMemo(() => {
    const source = own()
    return source && JSON.stringify(source.payload) !== JSON.stringify(item().payload || {})
  })
  const toast = (msg: string) => useUI.getState().toast(msg)
  const stop = () => {
    const id = item().id ?? ''
    confirmSheet({
      title: 'Stop sharing?',
      message: 'People who already took it keep their copy.',
      confirmText: 'Stop sharing',
      onConfirm: () =>
        withdrawShared(id)
          .then(() => {
            toast('Not shared any more.')
            props.close()
            props.onChanged?.()
          })
          .catch((e: unknown) => toast(sharedError(sharedErrorFields(e)))),
    })
  }
  const update = async () => {
    const source = own()
    if (!source) return
    const current = item()
    try {
      const r = await editShared(current.id ?? '', current.rev ?? 0, { payload: source.payload })
      toast(r.status === 'pending' ? 'On its way. An admin will have a quick look.' : 'New version shared.')
      if (r.item) {
        edited = true
        setItem(r.item)
      }
      props.onChanged?.()
    } catch (e) {
      toast(sharedError(sharedErrorFields(e)))
    }
  }
  const report = () => {
    const current = item()
    openSolidSheet((close) => <ReportSheet item={current} close={close} />)
  }

  return (
    <div {...sx(null, x.sheet)}>
      <div {...sx(null, x.sheetTop)}>
        <Preview item={item()} big />
        <div class="grow">
          <h3 {...sx(null, x.h3, x.sheetTitle)}>{item().title}</h3>
          <div class="small dim">
            {meta()?.one}
            {(item().version ?? 0) > 1 ? ` · version ${item().version}` : ''}
          </div>
        </div>
      </div>
      <Byline item={item()} />
      <Show when={(item().stats?.imports ?? 0) > 0}>
        <span {...sx('small dim', x.taken)}>{`Taken ${item().stats?.imports} times`}</span>
      </Show>
      <Show when={item().mine && item().status !== 'live'}>
        <p {...sx(null, x.note, statusStyle(item().status ?? ''))}>{statusWords(item().status)}</p>
      </Show>
      <Show when={newer()}>
        <p {...sx(null, x.note, x.stPending)}>
          {`${item().by?.name || 'someone who left'} shared a new version. Yours stays as it is; take the new one as another copy if you like.`}
        </p>
      </Show>
      <Show when={item().desc}>
        <p {...sx(null, x.desc)}>{item().desc}</p>
      </Show>
      <Detail item={item()} />
      <div {...sx(null, x.actions)}>
        <Switch fallback={<p class="small dim">Just to look at. Please do not save other people’s photos.</p>}>
          <Match when={item().mine}>
            <Show when={isStillShared(item())}>
              <Show when={changed()}>
                <Button variant="primary" onClick={update}>
                  Share the new version
                </Button>
              </Show>
              <Button onClick={stop}>Stop sharing</Button>
            </Show>
          </Match>
          <Match when={meta()?.take}>
            <Button variant="primary" disabled={busy()} onClick={take}>
              {item().type === 'tip' ? 'Add to my note' : busy() ? 'Taking…' : 'Take a copy'}
            </Button>
          </Match>
        </Switch>
        <Show when={!item().mine}>
          <Button variant="ghost" class="dim" icon="flag" onClick={report}>
            Report
          </Button>
        </Show>
      </div>
    </div>
  )
}
