type Sheets = typeof import('./settings-sheets.ts')
let loaded: Sheets | undefined
let pending: Promise<Sheets> | undefined

export function withSettingsSheets(open: (sheets: Sheets) => void) {
  if (loaded) open(loaded)
  else {
    pending ??= import('./settings-sheets.ts').then((sheets) => (loaded = sheets))
    void pending.then(open)
  }
}

export const checkinReminderSheet = () => withSettingsSheets((sheets) => sheets.checkinReminderSheet())
export const restSoundSheet = () => withSettingsSheets((sheets) => sheets.restSoundSheet())
