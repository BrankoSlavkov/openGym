// Settings → API tokens (docs/API_TOKENS.md): the pure helpers the token pages render with, apart
// from the server calls in api-tokens.ts (which bring the React Query client), so Solid code reads
// them on their own (migration-plan.md, C5). The categories mirror api/tokens.js TOKEN_CATEGORIES.
import type { GetConfig200, TokenScopes } from '../generated/models/index.ts'
import { appBase } from './api.ts'
import { fmtDate } from './format.ts'
import { categoryLabel } from './sharing-labels.ts'

export const TOKEN_CATEGORIES = [
  { id: 'workouts', max: 'apply' },
  { id: 'plans', max: 'apply' },
  { id: 'bodyweight', max: 'apply' },
  { id: 'measurements', max: 'apply' },
  { id: 'notes', max: 'view' },
] as const
export const TOKEN_DAYS = [7, 30, 90, 365, 0]

export type TokenCategory = (typeof TOKEN_CATEGORIES)[number]
/** The icon and tint of each category's row. */
export const TOKEN_ICON = {
  workouts: 'dumbbell',
  plans: 'calendar',
  bodyweight: 'scale',
  measurements: 'ruler',
  notes: 'pencil',
}
export const TOKEN_TINT = {
  workouts: 'var(--green)',
  plans: 'var(--orange)',
  bodyweight: 'var(--teal)',
  measurements: 'var(--indigo)',
  notes: 'var(--yellow)',
}
/** The levels a category's row offers. */
export const levelsOf = (c: TokenCategory) =>
  c.max === 'apply' ? (['off', 'view', 'apply'] as const) : (['off', 'view'] as const)
/** The words of an "Ends" choice. */
export const daysLabel = (d: number) => (d === 365 ? 'After a year' : d ? `After ${d} days` : 'When you revoke it')
/** True when nothing is ticked: a token must see something. */
export const seesNothing = (scopes: TokenScopes | null | undefined) =>
  TOKEN_CATEGORIES.every((c) => scopes?.[c.id] === 'off')
export const errText = (error: unknown) => (error instanceof Error && error.message) || 'Something went wrong'

export const tokensOn = (config: GetConfig200 | null | undefined, user: unknown, demo?: boolean) =>
  !!config?.api_tokens && !!user && !demo

/** Where the MCP endpoint is: the address this page is served at, plus /mcp. */
export function mcpAddress(
  loc: Pick<Location, 'origin' | 'pathname'> | null = typeof location !== 'undefined' ? location : null,
) {
  const base = (loc?.origin || '') + appBase(loc)
  return String(base).replace(/\/+$/, '') + '/mcp'
}

/** "Sees: Workouts, Plans & routines. May change: Plans & routines" for a token's scopes. */
export function tokenLine(scopes?: TokenScopes | null) {
  const at = (lv: 'view' | 'apply') =>
    TOKEN_CATEGORIES.filter((c) =>
      lv === 'view' ? ['view', 'apply'].some((level) => level === scopes?.[c.id]) : scopes?.[c.id] === lv,
    )
      .map((c) => categoryLabel(c.id))
      .join(', ')
  const parts = []
  const sees = at('view'),
    changes = at('apply')
  if (sees) parts.push(`Sees: ${sees}`)
  if (changes) parts.push(`May change: ${changes}`)
  return parts.join('. ') || 'Sees nothing right now'
}

/** When a token stops working, in words. */
export const endsLabel = (exp?: number | null, now = Date.now()) => {
  if (!exp) return 'When you revoke it'
  const d = new Date(exp)
  const iso =
    d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
  return fmtDate(iso, false, d.getFullYear() !== new Date(now).getFullYear())
}

/** The address a calendar app opens straight away: the same feed as webcal://. */
export const webcalUrl = (url?: string | null) => String(url || '').replace(/^https?:\/\//, 'webcal://')
