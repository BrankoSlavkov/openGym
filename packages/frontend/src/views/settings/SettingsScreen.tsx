/** @jsxImportSource @solidjs/web */
// Settings (v1.3.11), in Solid (migration-plan.md, D4; was views/Settings.tsx). The root is one screen:
// an account card, a row per page under four headings (/settings/<page>), and a search over every
// row. Rare things live one level further down (Workout → Fine-tuning). settings-pages.ts says which
// page holds what, and is what the search reads. `page` is the open page (null for the root), `find`
// a row a search hit asked for, which is scrolled to and flashed.
import { createMemo, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import type { PageId } from '../settings-pages.ts'
import { settingsCtx, settingsPreview } from './settings-ctx.ts'
import SettingsPage from './SettingsPage.solid.tsx'
import SettingsRoot from './SettingsRoot.solid.tsx'

export interface SettingsScreenProps {
  /** The open page; null for the root. */
  page: PageId | null
  /** A row a search hit asked for, scrolled to and flashed. */
  find?: string | null
  /** The row flashed instead when `find` does not turn up. */
  via?: string | null
  /** The router's key for the history entry this page is drawn for. */
  entryKey?: string | null
}

function Root(props: { entryKey: string | null }) {
  // One memo each over what they read, so the root's rows follow the profile without the root
  // itself being drawn again.
  const S = useStore.select((s) => s.S)
  const user = useStore.select((s) => s.user)
  const sync = useStore.select((s) => s.sync)
  const config = useStore.select((s) => s.config)
  const ctx = createMemo(() => settingsCtx({ S: S(), user: user(), sync: sync(), config: config() }))
  const preview = createMemo(() => settingsPreview(S()))
  return <SettingsRoot ctx={ctx} preview={preview} entryKey={props.entryKey} />
}

export default function SettingsScreen(props: SettingsScreenProps) {
  // Each page, and the root, is drawn afresh when the page changes (React's key={page}).
  return (
    <For each={[props.page ?? 'root']}>
      {(id) => (
        <Show
          when={id !== 'root' && (id as PageId)}
          fallback={<Root entryKey={untrack(() => props.entryKey ?? null)} />}
        >
          {(p) => (
            <SettingsPage
              page={untrack(p)}
              find={untrack(() => props.find ?? null)}
              via={untrack(() => props.via ?? null)}
            />
          )}
        </Show>
      )}
    </For>
  )
}
