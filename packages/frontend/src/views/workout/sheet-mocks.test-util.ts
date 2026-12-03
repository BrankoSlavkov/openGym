// For the workout tests that stand in for `sheets.tsx` (migration-plan.md, E3b). The React screen
// opened every sheet through that module; the Solid one opens each from its own module (the lazy
// sheet chunk, the Solid menu and confirm, the finish and start flows). `viaSheets(name)` is that
// module with each export the test's sheets.tsx stand-in also has replaced by the stand-in, so a
// test's spies see the Solid screen's calls:
//   vi.mock('../components/sheets/MenuSheet.solid.tsx', async () =>
//     (await import('./workout/sheet-mocks.test-util.ts')).viaSheets('menu'))
import { vi } from 'vite-plus/test'

const PATHS = {
  lazy: '../../components/sheets/solid-sheets-lazy.ts',
  menu: '../../components/sheets/MenuSheet.solid.tsx',
  confirm: '../../components/sheets/ConfirmSheet.solid.tsx',
  finish: '../../components/sheets/finish/finish-flow.ts',
  editExit: '../../components/sheets/edit-exit/workout-edit-exit.ts',
  start: '../../components/start/start-flow.ts',
} as const

export async function viaSheets(name: keyof typeof PATHS): Promise<Record<string, unknown>> {
  const actual = await vi.importActual<Record<string, unknown>>(PATHS[name])
  const stand: Record<string, unknown> = await import('../../sheets.tsx')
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
