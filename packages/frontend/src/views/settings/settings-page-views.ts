// SettingsPage.tsx loads each page and its data dependencies when the page is opened.
import { lazy, type Component } from 'solid-js'
import type { PageId } from '../settings-pages.ts'

export const SETTINGS_PAGE_VIEWS: Record<PageId, Component> = {
  alerts: lazy(() => import('./AlertsPage.tsx')),
  reminders: lazy(() => import('./NotificationsCard.tsx')),
  voice: lazy(() => import('../../components/VoiceSettings.tsx')),
  data: lazy(() => import('./DataPage.tsx')),
  trainer: lazy(() => import('../MyTrainer.tsx')),
  modules: lazy(() => import('../Modules.tsx')),
  connections: lazy(() => import('../Connections.tsx')),
  'api-tokens': lazy(() => import('../ApiTokens.tsx')),
  account: lazy(() => import('./AccountPage.tsx')),
  workout: lazy(() => import('./WorkoutPage.tsx')),
  advanced: lazy(() => import('./AdvancedPage.tsx')),
  plan: lazy(() => import('./PlanPage.tsx')),
  units: lazy(() => import('./UnitsPage.tsx')),
  equipment: lazy(() => import('./EquipmentCard.tsx')),
  look: lazy(() => import('./LookPage.tsx')),
  about: lazy(() => import('./AboutPage.tsx')),
}
