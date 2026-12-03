import { useStore } from '../../store/useStore.ts'
import { ownExerciseRest } from '../../lib/supersetFlow.ts'
import { durationSheet } from '../../components/DurationWheel.solid.tsx'
import { REST_MAX, fmtRest, restWheelValue } from '../../lib/duration.ts'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import type { Update } from './store-types.ts'

export function exerciseRestMenu(update: Update) {
  // An exercise's own rest, from its ⋯ menu: the default, no timer, or a time of its own, as on
  // its settings sheet. Like everything edited on the exercise from inside the session it is this
  // session's; the menu's Update routine offers to keep it.
  const openExerciseRest = (idx: number) => {
    const state = useStore.getState().S
    const entry = state.active?.entries?.[idx]
    if (!state.active || !entry) return
    const activeId = state.active.id
    const entryId = entry.id
    const own = ownExerciseRest(entry.target)
    const setRest = (sec: number | null) =>
      update((s) => {
        const e = s.active?.id === activeId ? s.active?.entries?.[idx] : null
        if (!e || e.id !== entryId) return
        const { restSec: _sec, restOff: _off, ...target } = e.target || {}
        e.target = sec == null ? target : sec > 0 ? { ...target, restSec: sec } : { ...target, restOff: true }
      })
    menuSheet({
      title: 'Rest for this exercise',
      items: [
        {
          icon: 'timer',
          label: `Default (${fmtRest(state.restSec)})`,
          on: own == null,
          onClick: () => setRest(null),
        },
        { icon: 'pause', label: 'No timer', on: own === 0, onClick: () => setRest(0) },
        // The wheel opens on the rest that applies now (#735), 0:00 on it is no timer.
        {
          icon: 'clock',
          label: 'Pick a time',
          on: (own ?? 0) > 0,
          onClick: () =>
            durationSheet({
              title: 'Rest for this exercise',
              value: restWheelValue(own, state.restSec),
              max: REST_MAX,
              off: 'No timer',
              onDone: (v) => setRest(v > 0 ? v : 0),
            }),
        },
      ],
    })
  }
  return openExerciseRest
}
