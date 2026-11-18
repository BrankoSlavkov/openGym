// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// Settings → Integrations (v1.4.4): which card shows where, and what it says.
import { describe, expect, it } from 'vitest'
import { webhookUrlProblem, normalizeWebhookUrl } from './integrations.ts'

describe('webhookUrlProblem', () => {
  it('asks for https, or http on a server that opened the home network', () => {
    expect(webhookUrlProblem('')).toMatch(/Paste/)
    expect(webhookUrlProblem('nope')).toMatch(/URL/)
    expect(webhookUrlProblem('http://192.168.1.2:8123/x')).toMatch(/https/)
    expect(webhookUrlProblem('http://192.168.1.2:8123/x', { lan: true })).toBeNull()
    expect(webhookUrlProblem('https://ha.example.com/api/webhook/x')).toBeNull()
    expect(webhookUrlProblem('ftp://x.example.com', { lan: true })).toMatch(/http:\/\//)
  })
})

describe('normalizeWebhookUrl', () => {
  it('puts https:// in front of a pasted host and path, and leaves the rest alone', () => {
    expect(normalizeWebhookUrl(' ha.example.com/api/webhook/x ')).toBe('https://ha.example.com/api/webhook/x')
    expect(normalizeWebhookUrl('homeassistant.local:8123/api/webhook/x')).toBe(
      'https://homeassistant.local:8123/api/webhook/x',
    )
    expect(normalizeWebhookUrl('http://192.168.1.5:8123/x')).toBe('http://192.168.1.5:8123/x')
    expect(normalizeWebhookUrl('ftp://nas/x')).toBe('ftp://nas/x')
    expect(normalizeWebhookUrl('not a url')).toBe('not a url')
    expect(normalizeWebhookUrl('')).toBe('')
  })
})

describe('the WebDAV card (#582)', () => {
  it('needs no server, says when the last backup failed, and stays out of the demo', async () => {
    const { cardState } = await import('./integrations.ts')
    expect(cardState('webdav', { user: null })).toEqual({ status: 'off', action: 'connect' })
    expect(cardState('webdav', { webdav: { url: 'https://x/', lastOk: 1 } })).toEqual({
      status: 'connected',
      action: 'manage',
    })
    expect(cardState('webdav', { webdav: { url: 'https://x/', last: { ok: false } } })).toEqual({
      status: 'attention',
      action: 'manage',
    })
    expect(cardState('webdav', { webdav: { url: 'https://x/', lastOk: 1, foreign: true } })).toEqual({
      status: 'attention',
      action: 'manage',
    })
    expect(cardState('webdav', { demo: true })).toBeNull()
  })
})

describe('the calendar card', () => {
  it('needs the server and its tokens, and says when it is on', async () => {
    const { cardState } = await import('./integrations.ts')
    expect(cardState('calendar', { user: null })).toEqual({ status: 'server', action: null })
    expect(cardState('calendar', { user: { id: 'u' }, tokens: false })).toBeNull()
    expect(cardState('calendar', { user: { id: 'u' }, tokens: true, calendar: { on: false } })).toEqual({
      status: 'off',
      action: 'connect',
    })
    expect(cardState('calendar', { user: { id: 'u' }, tokens: true, calendar: { on: true } })).toEqual({
      status: 'connected',
      action: 'manage',
    })
  })
})

describe('the Strava card (#478)', () => {
  it('only where the server offers it, an admin is told how; then connect, connected or attention', async () => {
    const { cardState } = await import('./integrations.ts')
    const u = { user: { id: 'u' } }
    expect(cardState('strava', { user: null })).toEqual({ status: 'server', action: null })
    expect(cardState('strava', { ...u, offered: ['webhook'] })).toBeNull()
    expect(cardState('strava', { ...u, admin: true, offered: [] })).toEqual({ status: 'off', action: 'open' })
    expect(cardState('strava', { ...u, offered: ['strava'], server: { connections: [] } })).toEqual({
      status: 'off',
      action: 'connect',
    })
    expect(
      cardState('strava', {
        ...u,
        offered: ['strava'],
        server: { connections: [{ provider: 'strava', status: 'connected' }] },
      }),
    ).toEqual({ status: 'connected', action: 'manage' })
    expect(
      cardState('strava', {
        ...u,
        offered: ['strava'],
        server: { connections: [{ provider: 'strava', status: 'attention' }] },
      }),
    ).toEqual({ status: 'attention', action: 'manage' })
  })
})
