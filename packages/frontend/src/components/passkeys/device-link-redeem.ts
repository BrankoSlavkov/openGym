// Opens the sheet that redeems a code from another device (DeviceLinkRedeemSheet.solid.tsx), loading
// it on first use so its controls and icons stay out of the first load (like password-sheets-lazy.ts).
// The shell calls it for a ?link= link, the sign-in screen and Settings → Account from a tap
// (migration-plan.md, D1). Once loaded it opens in the same tick; tests call `loadDeviceLinkRedeem()`
// in beforeAll.
type Sheet = typeof import('./DeviceLinkRedeemSheet.solid.tsx')
let loaded: Sheet | null = null
let loading: Promise<Sheet> | null = null

export const loadDeviceLinkRedeem = (): Promise<Sheet> =>
  (loading ??= import('./DeviceLinkRedeemSheet.solid.tsx').then((m) => (loaded = m)))

export const openDeviceLinkRedeem = (): void => {
  if (loaded) loaded.openDeviceLinkRedeemSheet()
  else void loadDeviceLinkRedeem().then((m) => m.openDeviceLinkRedeemSheet())
}
