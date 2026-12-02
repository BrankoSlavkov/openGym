/** @jsxImportSource @solidjs/web */
// The Settings pages that are Solid, for the React Settings to draw through a
// SolidIsland. Each view is made once here, so a Settings re-render hands the island the same
// function and the page is not drawn afresh. Each page is its own chunk, fetched when it is opened
// (the data layer it reads comes with it, not with Settings). A page that throws is caught here: the
// React error boundary does not see into the island. Gone when Settings is Solid (D).
import { Errored, lazy, Loading, type Component } from 'solid-js'

const ScreenFailed = lazy(() => import('../shell/ScreenFailed.solid.tsx').then((m) => ({ default: m.ScreenFailed })))

const page = (Page: Component) => () => (
  <Errored
    fallback={(err) => (
      <Loading fallback={null}>
        <ScreenFailed error={err()} />
      </Loading>
    )}
  >
    <Loading fallback={null}>
      <Page />
    </Loading>
  </Errored>
)

export const SOLID_SETTINGS_PAGES = {
  alerts: page(lazy(() => import('./settings/AlertsPage.solid.tsx'))),
  reminders: page(lazy(() => import('./settings/NotificationsCard.solid.tsx'))),
  voice: page(lazy(() => import('../components/VoiceSettings.solid.tsx'))),
  data: page(lazy(() => import('./settings/DataPage.solid.tsx'))),
  trainer: page(lazy(() => import('./MyTrainer.solid.tsx'))),
  modules: page(lazy(() => import('./Modules.solid.tsx'))),
  connections: page(lazy(() => import('./Connections.solid.tsx'))),
  'api-tokens': page(lazy(() => import('./ApiTokens.solid.tsx'))),
  account: page(lazy(() => import('./settings/AccountPage.solid.tsx'))),
  workout: page(lazy(() => import('./settings/WorkoutPage.solid.tsx'))),
  advanced: page(lazy(() => import('./settings/AdvancedPage.solid.tsx'))),
  plan: page(lazy(() => import('./settings/PlanPage.solid.tsx'))),
  units: page(lazy(() => import('./settings/UnitsPage.solid.tsx'))),
  equipment: page(lazy(() => import('./settings/EquipmentCard.solid.tsx'))),
  look: page(lazy(() => import('./settings/LookPage.solid.tsx'))),
  about: page(lazy(() => import('./settings/AboutPage.solid.tsx'))),
}
