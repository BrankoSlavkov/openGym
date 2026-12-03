// The "Auto" button on a timed exercise's card (lib/auto-run.ts, lib/auto-holds.ts): what a tap does,
// for the React (AutoRunButton.tsx) and Solid (AutoRunButton.solid.tsx) buttons alike
// (migration-plan.md, E1). On, the holds of this workout start by themselves, 15 s apart.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'

/** Turns Auto off when `on`, else on for this workout, with a word on how it starts. */
export function flipAutoRun(on: boolean) {
  if (on) {
    useUI.getState().stopAuto()
    return
  }
  useStore.getState().update((s: { active?: { autoRun?: boolean; autoHoldsOff?: boolean } | null }) => {
    if (s.active) {
      s.active.autoRun = true
      delete s.active.autoHoldsOff
    }
  })
  useUI.getState().toast('Auto on: start the first hold, the rest run by themselves')
}

/** The button's title, on or off. */
export const autoRunTitle = (on: boolean) =>
  on ? 'Holds start by themselves. Tap to stop.' : 'Start every hold by itself, 15 s apart'
