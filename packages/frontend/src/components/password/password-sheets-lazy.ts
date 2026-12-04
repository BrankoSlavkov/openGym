// Load password sheets and their controls on first use. Tests can preload them with
// loadPasswordSheets so an opener runs in the same tick.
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
