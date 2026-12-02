// A tap on one of the Coach's cards (was runAction in CoachActions.tsx): each opens a preview, and
// nothing happens until "yes" there. Routines and plan edits never come this way; they arrive as the
// plan card or the review card with their own Apply and Undo.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { parsePlan } from '../../lib/plan-share.ts'
import { confirmSheet } from '../sheets/ConfirmSheet.solid.tsx'
import { customExSheet, exerciseDetailSheet, planImportSheet } from '../sheets/solid-sheets-lazy.ts'
import { startBuiltSession, startFlow } from '../start/start-flow.ts'
import { itemLine, type CoachAction } from './coach-actions-core.ts'

const NOTE_MAX = 600

/** Opens the preview for `a`; every write goes through a confirm or the app's own form. */
export function runAction(a: CoachAction) {
  const st = useStore.getState()
  const S = st.S
  const toast = useUI.getState().toast
  switch (a.type) {
    case 'workout':
      if (S.active) return toast('Finish the current workout first.')
      return confirmSheet({
        title: `Start “${a.name}” now?`,
        message: a.items.map(itemLine).join('\n'),
        confirmText: 'Start',
        onConfirm: () =>
          startBuiltSession(
            a.items.map((it) => ({
              id: it.id,
              sets: it.sets,
              mode: it.sec ? 'time' : 'reps',
              ...(it.sec ? { sec: it.sec } : { reps: it.reps }),
              weight: it.weight || 0,
            })),
            a.name,
          ),
      })
    case 'start': {
      const r = (S.routines || []).find((x) => x.id === a.routineId)
      if (!r) return toast('That routine is gone.')
      if (S.active) return toast('Finish the current workout first.')
      return confirmSheet({
        title: `Start “${r.name}” now?`,
        confirmText: 'Start',
        onConfirm: () => startFlow([r.id]),
      })
    }
    case 'note':
      return confirmSheet({
        title: 'Should the Coach remember this?',
        message: a.text,
        confirmText: 'Remember',
        onConfirm: () => {
          st.update((s) => {
            if (!s.coach?.profile) return
            const cur = String(s.coach.profile.notes || '').trim()
            s.coach.profile.notes = (cur ? cur + '\n' + a.text : a.text).slice(-NOTE_MAX)
          })
          toast('Saved to what the Coach knows about you')
        },
      })
    case 'exercise':
      return customExSheet(null, () => toast('Added to your exercises'), a.name)
    case 'show': {
      const ex = EXIDX[a.exId]
      return ex ? exerciseDetailSheet(ex) : toast('Unknown exercise')
    }
    case 'import':
      return import('../../lib/routine-library.ts')
        .then((m) => m.importBundle(a.libraryId))
        .then((b) => {
          if (!b) return toast('That plan isn’t in the library any more.')
          planImportSheet(parsePlan(b, S.unit || 'kg'))
        })
        .catch(() => toast('That plan isn’t in the library any more.'))
  }
}
