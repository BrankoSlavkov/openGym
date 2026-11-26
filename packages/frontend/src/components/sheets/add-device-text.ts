// The sign-in question's words (migration-plan.md, B1: plain, so sheets.tsx exports them without
// loading the Solid sheets; askAddDeviceData in AddDeviceData.solid.ts asks it).

// "1 workouts and 1 weigh-ins" read wrong: a count of one takes the singular, per noun. Four
// whole sentences rather than two spliced counts, so every language keeps its own word order.
export function addDeviceDataMessage(workouts: number, weighIns: number): string {
  const one = (n: number) => Number(n) === 1
  return one(workouts)
    ? one(weighIns)
      ? `${workouts} workout and ${weighIns} weigh-in were logged on this device while signed out. Add them to your profile, or keep the profile exactly as it is on the server.`
      : `${workouts} workout and ${weighIns} weigh-ins were logged on this device while signed out. Add them to your profile, or keep the profile exactly as it is on the server.`
    : one(weighIns)
      ? `${workouts} workouts and ${weighIns} weigh-in were logged on this device while signed out. Add them to your profile, or keep the profile exactly as it is on the server.`
      : `${workouts} workouts and ${weighIns} weigh-ins were logged on this device while signed out. Add them to your profile, or keep the profile exactly as it is on the server.`
}
// Sign-in found workouts on this device that the profile does not have (logged while signed
// out). The profile is the truth — settings and plan come from the server either way — the
// question is only whether these entries are added to it or dropped. Resolves true to add.
// Routines and the rest of a plan made here while signed out: asked about as well (they come along
// with "Add them"), in their own words when there is nothing else.
export function addDeviceSetupMessage(routines: number | undefined): string {
  const n = Number(routines) || 0
  return n === 0
    ? 'Your plan, notes or gym cards on this device were set up while signed out. Add them to your profile, or keep the profile exactly as it is on the server.'
    : n === 1
      ? `${n} routine was made on this device while signed out. Add it to your profile, or keep the profile exactly as it is on the server.`
      : `${n} routines were made on this device while signed out. Add them to your profile, or keep the profile exactly as it is on the server.`
}
