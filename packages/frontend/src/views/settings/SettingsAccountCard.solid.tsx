/** @jsxImportSource @solidjs/web */
// The account card at the top of the Settings root (migration-plan.md, D4; was in SettingsRoot.tsx):
// who this is, and the one line that matters about it. Opens Settings → Account.
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import Icon from '../../components/Icon.solid.tsx'
import { AvatarFace } from '../../components/avatar/AvatarFace.solid.tsx'
import { PinnedBadges } from '../../components/ProfileBadges.solid.tsx'
import { Section } from '../../components/ui.solid.ts'

export default function SettingsAccountCard(props: { badges: boolean; onOpen: () => void }) {
  const name = useStore.select((s) => (s.user ? s.user.name || '' : null))
  // Only whether sync needs a look, not the whole sync record.
  const syncBad = useStore.select((s) => !!(s.sync && s.sync.status && s.sync.status !== 'ok'))
  const acct = createMemo(() =>
    DEMO
      ? { title: 'Demo', sub: 'Example data, only in this browser.' }
      : name() != null
        ? { title: name() || 'Account', sub: syncBad() ? 'Sync needs a look' : 'Account, devices and sync' }
        : { title: 'Guest', sub: 'Your data lives on this device. Sign in to sync.' },
  )
  // The face: one's own picture (components/avatar/), else the name's first letter, else the icon.
  const faceName = () => {
    const n = name()
    return n != null && !DEMO ? String(n).trim() || '?' : null
  }
  return (
    <Section>
      <button class="lrow tap sp-acct" data-tour="settings-account" onClick={() => props.onOpen()}>
        <AvatarFace name={faceName()} />
        <span class="lrow-m">
          <span class="lrow-t">{acct().title}</span>
          <span class="lrow-s">{acct().sub}</span>
        </span>
        {/* Badges pinned to the profile (lib/levels.js), from Stats → Week streak → Level. */}
        <Show when={props.badges}>
          <PinnedBadges />
        </Show>
        <Icon name="chevronRight" class="lrow-c" />
      </button>
    </Section>
  )
}
