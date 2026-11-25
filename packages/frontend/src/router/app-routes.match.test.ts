import { describe, expect, it } from 'vite-plus/test'
import { matchPath } from './app-routes.ts'

describe('app routes on @solidjs/router', () => {
  it('matches a screen with its params and gate', () => {
    expect(matchPath('/plan/r/r1')).toMatchObject({ view: 'RoutineEdit', params: { id: 'r1' } })
    expect(matchPath('/community')).toMatchObject({ view: 'Community', gate: 'community' })
    expect(matchPath('/settings/units')).toMatchObject({ view: 'Settings', params: { page: 'units' } })
    expect(matchPath('/settings')).toMatchObject({ view: 'Settings' })
  })
  it('knows old addresses and nothing else', () => {
    expect(matchPath('/coach/proposal')).toMatchObject({ redirect: '/coach', gate: 'coach' })
    expect(matchPath('/nowhere')).toBeNull()
    expect(matchPath('/')).toBeNull()
  })
})
