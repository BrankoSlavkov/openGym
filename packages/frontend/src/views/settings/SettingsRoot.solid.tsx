/** @jsxImportSource @solidjs/web */
// The Settings root (migration-plan.md, D4; was SettingsRoot.tsx): the account card, a row per page
// under its heading, and a search over every row. A hit opens its page with the row to flash.
import { createMemo, createSignal, For, Show, untrack, type Accessor } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import { coachAvailable } from '../../lib/coach.ts'
import { nav } from '../../lib/nav.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Section, Row, SearchField } from '../../components/ui.solid.ts'
import { searchSettings, type SettingsCtx, type SettingsHit } from '../settings-pages.ts'
import { styles } from '../Settings.styles.ts'
import type { Preview } from './settings-ctx.ts'
import SettingsAccountCard from './SettingsAccountCard.solid.tsx'
import SettingsRootGroups from './SettingsRootGroups.solid.tsx'

// What was typed into the search, kept while you step into a hit and back out again: tied to
// the history entry it was typed on, so the browser's Back brings the
// results back, while Settings opened afresh from anywhere (the gear, a tab) starts at the root.
let lastQuery: { q: string; key: string | null } = { q: '', key: null }

export interface SettingsRootProps {
  ctx: Accessor<SettingsCtx>
  preview: Accessor<Preview>
  /** The router's key for this history entry (the entry before, for the page under an edge swipe). */
  entryKey: string | null
}

// A hit: its page, with the row to flash; a root row that is a screen of its own, that screen.
const go = (hit: SettingsHit) => {
  if (hit.route) {
    nav(hit.route)
    return
  }
  nav(
    '/settings/' + hit.page,
    hit.isPage ? undefined : { state: hit.via ? { find: hit.title, via: hit.via } : { find: hit.title } },
  )
}
const open = (id: string) => nav('/settings/' + id)

export default function SettingsRoot(props: SettingsRootProps) {
  // Taken once. From the router rather than window.history: drawn under an edge swipe back the
  // page is the entry before the current one.
  const key = untrack(() => {
    const k = props.entryKey
    return k && k !== 'default' && k !== 'back-preview' ? k : window.history.state?.key || null
  })
  const [q, setQ] = createSignal(key && lastQuery.key === key ? lastQuery.q : '')
  const set = (v: string) => {
    lastQuery = { q: v, key }
    setQ(v)
  }
  const hits = createMemo(() => (q().trim() ? searchSettings(q(), props.ctx()) : null))
  // Only while the server offers the Coach (the flag every Coach screen reads): on a box without
  // it the admin dashboard has no Coach card to land on.
  const config = useStore.select((s) => s.config)
  const adminCoach = createMemo(() => {
    const c = props.ctx()
    return !DEMO && !!c.user?.admin && coachAvailable(config(), c.user) && (!c.mod || c.mod('coach'))
  })
  const badges = createMemo(() => !!props.ctx().mod?.('motivation'))
  return (
    <div class="narrow">
      <div {...sx('sp-nav', styles.spNav)}>
        <button class="sp-back" data-back="/home" onClick={() => nav('/home')} aria-label="Home">
          <Icon name="chevronLeft" />
          <span>Home</span>
        </button>
      </div>
      <h1 {...sx('sp-root-title', styles.spRootTitle)}>Settings</h1>
      <div {...sx('sp-search', styles.spSearch)}>
        <SearchField
          value={q()}
          onInput={(e) => set(e.currentTarget.value)}
          onClear={() => set('')}
          placeholder="Search…"
          aria-label="Search settings"
          inputmode="search"
          enterkeyhint="search"
          autocomplete="off"
        />
      </div>
      <Show
        when={hits()}
        fallback={
          <>
            <SettingsAccountCard badges={badges()} onOpen={() => open('account')} />
            <SettingsRootGroups ctx={props.ctx} preview={props.preview} adminCoach={adminCoach()} open={open} />
            <div class="dim small sp-version">RepLedger v{__APP_VERSION__}</div>
          </>
        }
      >
        {(list) => (
          <Show
            when={list().length}
            fallback={<div {...sx('sp-empty', styles.spEmpty)}>{`No setting matches “${q().trim()}”.`}</div>}
          >
            <Section title={list().length === 1 ? `${list().length} result` : `${list().length} results`}>
              <For each={list().slice(0, 40)}>
                {(h) => (
                  <Row
                    icon={h.icon}
                    iconTint={h.tint}
                    title={h.label}
                    subtitle={h.trail}
                    accessory="chevron"
                    onClick={() => go(h)}
                  />
                )}
              </For>
            </Section>
          </Show>
        )}
      </Show>
    </div>
  )
}
