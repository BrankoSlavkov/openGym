// Reuse a test's sheets.ts mocks for direct imports from the same sheet modules.
// viaSheets(name) replaces overlapping exports so the same spies see both sets of calls.
//   vi.mock('../components/sheets/MenuSheet.tsx', async () =>
//     (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('menu'))
import { vi } from 'vite-plus/test'

const PATHS = {
  lazy: '../../components/sheets/sheets-lazy.ts',
  menu: '../../components/sheets/MenuSheet.tsx',
  confirm: '../../components/sheets/ConfirmSheet.tsx',
  finish: '../../components/sheets/finish/finish-flow.ts',
  editExit: '../../components/sheets/edit-exit/workout-edit-exit.ts',
  start: '../../components/start/start-flow.ts',
} as const

export async function viaSheets(name: keyof typeof PATHS): Promise<Record<string, unknown>> {
  const actual = await vi.importActual<Record<string, unknown>>(PATHS[name])
  const stand: Record<string, unknown> = await import('../../sheets.ts')
  const out: Record<string, unknown> = { ...actual }
  for (const key of Object.keys(actual)) {
    let value: unknown
    try {
      value = stand[key]
    } catch {
      continue // not in the test's stand-in: the real one
    }
    if (value !== undefined && value !== actual[key]) out[key] = value
  }
  return out
}
