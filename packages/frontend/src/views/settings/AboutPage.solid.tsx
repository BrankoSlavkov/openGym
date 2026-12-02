/** @jsxImportSource @solidjs/web */
import { useUI } from '../../store/useUI.ts'
import { For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { startTour, TUTORIALS, TUTORIAL_COPY, tutorialDone } from '../../lib/tour.ts'
import { IS_ANDROID } from '../../lib/api.ts'
import { Section, Row } from '../../components/ui.solid.ts'
import { standalone, APPLE_UA } from './device.ts'

// The tutorials' rows in About & updates.
const TUTORIAL_ICON: Record<string, string> = {
  plan: 'calendar',
  custom: 'plusCircle',
  edit: 'pencil',
  backup: 'folder',
}

// Settings → About & updates.
export default function AboutPage() {
  const user = useStore.select((s) => s.user)
  const { toast } = useUI.getState()
  return (
    <>
      <Section footer="The web app updates together with your server.">
        <Row icon="info" iconTint="var(--grey)" title="Version" value={'v' + __APP_VERSION__} />
      </Section>
      {/* Tutorials (components/Tour.jsx): the tour from the top, and the four short guided runs
          its closing card offers. Not over a running workout: the tour's practice session and the
          tutorials' copies would have to stand in for the real one. */}
      <Section title="Tutorials">
        <Row
          icon="lightbulb"
          iconTint="var(--yellow)"
          title="Show the tour again"
          subtitle="A one-minute walk around the app"
          accessory="chevron"
          onClick={() =>
            useStore.getState().S.active ? toast('Finish your workout first, then the tour is all yours.') : startTour()
          }
        />
        <For each={TUTORIALS}>
          {(f) => {
            const [title, sub] = TUTORIAL_COPY[f]()
            const done = useStore.select(() => tutorialDone(f))
            return (
              <Row
                icon={TUTORIAL_ICON[f]}
                iconTint="var(--yellow)"
                title={title}
                subtitle={sub}
                accessory="chevron"
                value={done() ? 'Done' : null}
                onClick={() =>
                  useStore.getState().S.active
                    ? toast('Finish your workout first, then the tour is all yours.')
                    : startTour(null, f)
                }
              />
            )
          }}
        </For>
      </Section>
      {/* Support: the project's own donation pages. Plain links, no pop-up asking for anything. */}
      <Section title="Support upstream openGym" footer="Support the openGym project that RepLedger is based on.">
        <Row
          icon="heart"
          iconTint="var(--pink)"
          title="Buy me a coffee"
          subtitle="Buy Me a Coffee"
          accessory="chevron"
          onClick={() => window.open('https://buymeacoffee.com/duartesantos', '_blank', 'noopener')}
        />
        <Row
          icon="heart"
          iconTint="var(--blue)"
          title="Ko-fi"
          accessory="chevron"
          onClick={() => window.open('https://ko-fi.com/opengym', '_blank', 'noopener')}
        />
        <Row
          icon="heart"
          iconTint="var(--purple)"
          title="GitHub Sponsors"
          accessory="chevron"
          onClick={() => window.open('https://github.com/sponsors/DuarteSantos8', '_blank', 'noopener')}
        />
      </Section>
      {/* "Add to Home screen": not once it is installed. Safari's
          Share menu only on Apple (an iPad says Macintosh too); Windows and Linux get Chrome's
          install icon instead of an iPhone tip. */}
      <Show when={!standalone()}>
        <Section title="Tip">
          <Row
            icon="share"
            iconTint="var(--blue)"
            title={
              IS_ANDROID
                ? 'In Chrome: ⋮ menu → Add to Home screen'
                : APPLE_UA
                  ? 'In Safari: Share → Add to Home Screen'
                  : 'In Chrome or Edge: the install icon in the address bar'
            }
            subtitle={
              'to install RepLedger as a full-screen app.' +
              ' ' +
              (user()
                ? 'Your data syncs with your profile. Sign in anywhere and it’s there.'
                : 'Guest data stays on this device, so export a backup now and then!')
            }
          />
        </Section>
      </Show>
      {/* The version, where the support template tells people to look for it. */}
      <div class="dim small sp-version">
        RepLedger v{__APP_VERSION__} · {'free & open source (AGPL v3)'}
        <br />
        <a href="https://github.com/DuarteSantos8/openGym" target="_blank" rel="noopener">
          <span>Source code</span>
        </a>
        <br />
        {/* Attribution the media licence asks for word for word (agreement §8c), so it is not translated.
            The spans keep each link's words above its neighbours' 44 px tap targets (index.css). */}
        Exercise media © Aliaksandr Makatserchyk,{' '}
        <a href="https://gymvisual.com/" target="_blank" rel="noopener">
          <span>Gym visual</span>
        </a>
        , gymvisual.com. Media licensed for use in openGym only; see{' '}
        <a href="https://github.com/DuarteSantos8/openGym/blob/main/NOTICE.md" target="_blank" rel="noopener">
          <span>NOTICE.md</span>
        </a>
      </div>
    </>
  )
}
