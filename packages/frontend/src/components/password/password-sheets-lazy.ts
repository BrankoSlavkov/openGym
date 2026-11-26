// The Solid password sheets for React callers (ServerSync, Settings → Account), same names and
// arguments as before, loading their chunk on first use so the sheets' icons (Lucide) and controls
// stay out of the first load (migration-plan.md, A5; like sheets/solid-sheets-lazy.ts). Once loaded a
// sheet opens in the same tick; `loadPasswordSheets()` fetches it ahead (tests call it in beforeAll).
type Sheets = typeof import('./password-sheets.ts')
let loaded: Sheets | null = null
let loading: Promise<Sheets> | null = null

export const loadPasswordSheets = (): Promise<Sheets> =>
  (loading ??= import('./password-sheets.ts').then((m) => (loaded = m)))

function open(run: (m: Sheets) => void): void {
  if (loaded) run(loaded)
  else void loadPasswordSheets().then(run)
}

export const openPasswordSignIn = (onPasskey?: (() => void) | null) => open((m) => m.openPasswordSignIn(onPasskey))
export const openPasswordRegister = () => open((m) => m.openPasswordRegister())
