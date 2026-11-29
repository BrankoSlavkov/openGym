// The token pages' pure helpers (api-tokens-core.ts).
import { describe, expect, it } from 'vite-plus/test'
import { daysLabel, mcpAddress, seesNothing, tokenLine, webcalUrl } from './api-tokens-core.ts'

describe('API token helpers', () => {
  it('tokenLine and mcpAddress', () => {
    expect(tokenLine({ workouts: 'off' })).toBe('Sees nothing right now')
    expect(tokenLine({ workouts: 'view', plans: 'apply' })).toBe(
      'Sees: Workouts, Plans & routines. May change: Plans & routines',
    )
    expect(mcpAddress({ origin: 'https://g.example', pathname: '/' })).toBe('https://g.example/mcp')
  })
  it('the Ends choices, an empty pick, and the webcal address', () => {
    expect([7, 365, 0].map(daysLabel)).toEqual(['After 7 days', 'After a year', 'When you revoke it'])
    expect(seesNothing({ workouts: 'off', plans: 'off', bodyweight: 'off', measurements: 'off', notes: 'off' })).toBe(
      true,
    )
    expect(seesNothing({ workouts: 'view' })).toBe(false)
    expect(webcalUrl('https://g.example/api/calendar/x.ics')).toBe('webcal://g.example/api/calendar/x.ics')
  })
})
