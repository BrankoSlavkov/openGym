/** @jsxImportSource @solidjs/web */
// The Settings root's page rows under their headings (migration-plan.md, D4; was in SettingsRoot.tsx).
// A group with no row for this profile is left out; each row shows its page's value beside the title.
import { createMemo, For, Show, type Accessor } from 'solid-js'
import { DEMO } from '../../lib/demo.ts'
import { nav } from '../../lib/nav.ts'
import { Section, Row } from '../../components/ui.solid.ts'
import { PAGES, ROOT_GROUPS, onRoot, type PageId, type SettingsCtx } from '../settings-pages.ts'
import type { Preview } from './settings-ctx.ts'

export interface SettingsRootGroupsProps {
  ctx: Accessor<SettingsCtx>
  preview: Accessor<Preview>
  adminCoach: boolean
  open: (id: PageId) => void
}

export default function SettingsRootGroups(props: SettingsRootGroupsProps) {
  return (
    <For each={ROOT_GROUPS}>
      {(g) => {
        // The page ids are strings, so a store edit keeps the rows that stay.
        const ids = createMemo(() => g.ids.filter((id) => onRoot(id, props.ctx())))
        return (
          <Show when={ids().length}>
            <Section title={g.title}>
              <For each={ids()}>
                {(id) => (
                  <Row
                    icon={PAGES[id].icon}
                    iconTint={PAGES[id].tint}
                    title={PAGES[id].title}
                    value={props.preview()[id]?.() || null}
                    accessory="chevron"
                    onClick={() => props.open(id)}
                    class="sp-root-row"
                    tour={'settings-' + id}
                  />
                )}
              </For>
              {/* The Coach is the server's, set up by an admin on the admin dashboard. Its admins get a
                  row here, straight to that card; nobody else has anything to set. */}
              <Show when={g.title === 'Connections' && props.adminCoach}>
                <Row
                  icon="sparkles"
                  iconTint="var(--green)"
                  title="AI Coach"
                  value="Admin"
                  accessory="chevron"
                  onClick={() => nav('/admin', { state: { section: 'coach' } })}
                  class="sp-root-row"
                />
              </Show>
              {/* Claude, ChatGPT or Gemini on the plan people already pay for, with RepLedger as their
                  connector (views/Assistants.solid.tsx). Everywhere but the demo. */}
              <Show when={g.title === 'Connections' && !DEMO}>
                <Row
                  icon="chat"
                  iconTint="var(--acc)"
                  title="Use your subscription"
                  accessory="chevron"
                  onClick={() => nav('/assistants')}
                  class="sp-root-row"
                />
              </Show>
            </Section>
          </Show>
        )
      }}
    </For>
  )
}
