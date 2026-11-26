/** @jsxImportSource @solidjs/web */
// One bar, two meanings: the rest countdown between sets, and the work countdown during a timed set
// (issue #16), plus the count-in before a hold that starts by itself (migration-plan.md, A4; was
// RestTimer.tsx). They are mutually exclusive by construction (startWork() stops any running rest),
// so the bar never has to show two at once.
//
// On the workout screen (which has no tab bar) the bar is docked at the bottom edge instead of
// floating as a card over the next set's row; elsewhere it sits on top of the tab bar. The progress
// runs along its top edge, so it takes no width from the buttons, and it shrinks by transform, not
// width: a scaled bar is the compositor's alone, a width transition lays the page out every frame.
import { createEffect, Match, Switch } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import CountInBar from './rest-timer/CountInBar.solid.tsx'
import WorkBar from './rest-timer/WorkBar.solid.tsx'
import RestBar from './rest-timer/RestBar.solid.tsx'

export { applyRestLeft } from './rest-timer/rest-left.ts'

export default function RestTimer() {
  const timer = useUI.select((s) => s.timer)
  const work = useUI.select((s) => s.work)
  const countIn = useUI.select((s) => s.countIn)
  const autoSay = useUI.select((s) => s.autoSay)
  const on = () => !!(countIn() || work() || timer())
  // The page keeps room at its bottom for the bar (index.css body.resting), so the last set and
  // the Finish button can scroll clear of it.
  createEffect(on, (v) => {
    document.body.classList.toggle('resting', v)
    return () => document.body.classList.remove('resting')
  })
  return (
    <>
      {/* The count-in's "3", "2", "1", "Go!", read out politely. Always in the page, in the same
          place, so it is not a new region each time the bar changes from count-in to hold. */}
      <span class="vh" role="status" aria-live="polite">
        {autoSay()}
      </span>
      <Switch>
        <Match when={countIn()}>{(c) => <CountInBar c={c()} />}</Match>
        <Match when={work()}>{(w) => <WorkBar w={w()} />}</Match>
        <Match when={timer()}>{(t) => <RestBar t={t()} />}</Match>
      </Switch>
    </>
  )
}
