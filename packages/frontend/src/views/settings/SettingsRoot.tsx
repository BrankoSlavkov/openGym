import { useState } from 'react'
import * as stylex from '@stylexjs/stylex'
import { styles } from '../Settings.styles.ts'
import { useNavigate } from '../../router/hooks.tsx'
import { useStore, type StoreUser, type SyncInfo } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import { coachAvailable } from '../../lib/coach.ts'
import Icon from '../../components/Icon.tsx'
import { PinnedBadges } from '../../components/Streak.tsx'
import { AvatarFace } from '../../components/Avatar.tsx'
import { Section, Row, SearchField } from '../../components/ui.tsx'
import {
  PAGES,
  ROOT_GROUPS,
  onRoot,
  searchSettings,
  type PageId,
  type SettingsCtx,
  type SettingsHit,
} from '../settings-pages.ts'

// What was typed into the search, kept while you step into a hit and back out again: tied to
// the history entry it was typed on, so the browser's Back brings the
// results back, while Settings opened afresh from anywhere (the gear, a tab) starts at the root.
let lastQuery: { q: string; key: string | null } = { q: '', key: null }

/** The value a root row shows beside its title. */
export type Preview = Partial<Record<PageId, () => string>>
interface SettingsRootProps {
  ctx: SettingsCtx
  preview: Preview
  open: (id: string) => void
  user: StoreUser | null
  sync: SyncInfo | null
  home: () => void
  go: (hit: SettingsHit) => void
  entryKey: string | null
}
export function SettingsRoot({ ctx, preview, open, user, sync, home, go, entryKey }: SettingsRootProps) {
  // The router's key for this history entry, taken once. From the router rather than
  // window.history: drawn under an edge swipe back the page is the entry before the current one.
  const [key] = useState(() =>
    entryKey && entryKey !== 'default' && entryKey !== 'back-preview' ? entryKey : window.history.state?.key || null,
  )
  const [q, setQ] = useState(() => (key && lastQuery.key === key ? lastQuery.q : ''))
  const set = (v: string) => {
    lastQuery = { q: v, key }
    setQ(v)
  }
  const hits = q.trim() ? searchSettings(q, ctx) : null
  // The account card: who this is, and the one line that matters about it.
  const acct = DEMO
    ? { title: 'Demo', sub: 'Example data, only in this browser.' }
    : user
      ? {
          title: user.name || 'Account',
          sub: sync && sync.status && sync.status !== 'ok' ? 'Sync needs a look' : 'Account, devices and sync',
        }
      : { title: 'Guest', sub: 'Your data lives on this device. Sign in to sync.' }
  // The face: one's own picture (components/Avatar.jsx), else the name's first letter, else the icon.
  const faceName = user && !DEMO ? String(user.name || '').trim() || '?' : null
  const nav = useNavigate()
  // Only while the server offers the Coach (the flag every Coach screen reads): on a box without
  // it the admin dashboard has no Coach card to land on.
  const config = useStore((s) => s.config)
  const adminCoach = !DEMO && !!user?.admin && coachAvailable(config, user) && (!ctx.mod || ctx.mod('coach'))
  return (
    <div className="narrow">
      <div className={'sp-nav ' + stylex.props(styles.spNav).className}>
        <button className="sp-back" data-back="/home" onClick={home} aria-label="Home">
          <Icon name="chevronLeft" />
          <span>Home</span>
        </button>
      </div>
      <h1 className={'sp-root-title ' + stylex.props(styles.spRootTitle).className}>Settings</h1>
      <div className={'sp-search ' + stylex.props(styles.spSearch).className}>
        <SearchField
          value={q}
          onChange={(e) => set(e.target.value)}
          onClear={() => set('')}
          placeholder="Search…"
          aria-label="Search settings"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
        />
      </div>
      {hits ? (
        hits.length ? (
          <Section title={hits.length === 1 ? `${hits.length} result` : `${hits.length} results`}>
            {hits.slice(0, 40).map((h) => (
              <Row
                key={h.page + ':' + h.title}
                icon={h.icon}
                iconTint={h.tint}
                title={h.label}
                subtitle={h.trail}
                accessory="chevron"
                onClick={() => go(h)}
              />
            ))}
          </Section>
        ) : (
          <div className={'sp-empty ' + stylex.props(styles.spEmpty).className}>
            {`No setting matches “${q.trim()}”.`}
          </div>
        )
      ) : (
        <>
          <Section>
            <button className="lrow tap sp-acct" data-tour="settings-account" onClick={() => open('account')}>
              <AvatarFace name={faceName} />
              <span className="lrow-m">
                <span className="lrow-t">{acct.title}</span>
                <span className="lrow-s">{acct.sub}</span>
              </span>
              {/* Badges pinned to the profile (lib/levels.js), from Stats → Week streak → Level. */}
              {ctx.mod?.('motivation') && <PinnedBadges />}
              <Icon name="chevronRight" className="lrow-c" />
            </button>
          </Section>
          {ROOT_GROUPS.map((g) => ({ ...g, ids: g.ids.filter((id) => onRoot(id, ctx)) }))
            .filter((g) => g.ids.length)
            .map((g) => (
              <Section key={g.ids[0]} title={g.title}>
                {g.ids.map((id) => (
                  <Row
                    key={id}
                    icon={PAGES[id].icon}
                    iconTint={PAGES[id].tint}
                    title={PAGES[id].title}
                    value={preview[id]?.() || null}
                    accessory="chevron"
                    onClick={() => open(id)}
                    className="sp-root-row"
                    tour={'settings-' + id}
                  />
                ))}
                {/* The Coach is the server's, set up by an admin on the admin dashboard. Its admins get a
              row here, straight to that card; nobody else has anything to set. */}
                {g.title === 'Connections' && adminCoach && (
                  <Row
                    icon="sparkles"
                    iconTint="var(--green)"
                    title="AI Coach"
                    value="Admin"
                    accessory="chevron"
                    onClick={() => nav('/admin', { state: { section: 'coach' } })}
                    className="sp-root-row"
                  />
                )}
                {/* Claude, ChatGPT or Gemini on the plan people already pay for, with RepLedger as their
              connector (views/Assistants.jsx). Everywhere but the demo. */}
                {g.title === 'Connections' && !DEMO && (
                  <Row
                    icon="chat"
                    iconTint="var(--acc)"
                    title="Use your subscription"
                    accessory="chevron"
                    onClick={() => nav('/assistants')}
                    className="sp-root-row"
                  />
                )}
              </Section>
            ))}
          <div className="dim small sp-version">RepLedger v{__APP_VERSION__}</div>
        </>
      )}
    </div>
  )
}
