// The Settings pages, each its own chunk fetched when it is opened (the data layer it reads comes
// with it, not with Settings). Drawn by views/settings/SettingsPage.solid.tsx (migration-plan.md, D4;
// was settings-solid-pages.solid.tsx, for the React Settings' SolidIsland).
import { lazy, type Component } from 'solid-js'
import type { PageId } from '../settings-pages.ts'

export const SETTINGS_PAGE_VIEWS: Record<PageId, Component> = {
  alerts: lazy(() => import('./AlertsPage.solid.tsx')),
  reminders: lazy(() => import('./NotificationsCard.solid.tsx')),
  voice: lazy(() => import('../../components/VoiceSettings.solid.tsx')),
  data: lazy(() => import('./DataPage.solid.tsx')),
  trainer: lazy(() => import('../MyTrainer.solid.tsx')),
  modules: lazy(() => import('../Modules.solid.tsx')),
  connections: lazy(() => import('../Connections.solid.tsx')),
  'api-tokens': lazy(() => import('../ApiTokens.solid.tsx')),
  account: lazy(() => import('./AccountPage.solid.tsx')),
  workout: lazy(() => import('./WorkoutPage.solid.tsx')),
  advanced: lazy(() => import('./AdvancedPage.solid.tsx')),
  plan: lazy(() => import('./PlanPage.solid.tsx')),
  units: lazy(() => import('./UnitsPage.solid.tsx')),
  equipment: lazy(() => import('./EquipmentCard.solid.tsx')),
  look: lazy(() => import('./LookPage.solid.tsx')),
  about: lazy(() => import('./AboutPage.solid.tsx')),
}
