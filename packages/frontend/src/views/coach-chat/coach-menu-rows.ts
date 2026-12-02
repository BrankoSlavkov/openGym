// The rows of the Coach's menu, in order: which are offered, and what each does once the menu closes.
import { DEMO } from '../../lib/demo.ts'
import { canRevert } from '../../lib/coach.ts'
import { cadenceLabel } from './cadence.ts'
import {
  aiConsentSheet,
  cadenceSheet,
  coachSeesSheet,
  pickRoutine,
  showCohort,
  showHistory,
} from './chat-sheets.solid.tsx'
import type { CoachMenuProps } from './CoachMenu.solid.tsx'

interface MenuRow {
  icon: string
  tint: string
  title: string
  subtitle?: string
  run?: () => unknown
  /** Another page instead. */
  to?: string
}

export function menuRows({ S, idle, hasWorkout, community, chat }: CoachMenuProps): MenuRow[] {
  const rows: (MenuRow | false)[] = [
    idle && {
      icon: 'sparkles',
      tint: 'var(--acc)',
      title: 'Ask for a review',
      subtitle: 'What would the Coach change after your last sessions?',
      run: chat.askReview,
    },
    idle &&
      hasWorkout && {
        icon: 'checkCircle',
        tint: 'var(--green)',
        title: 'Review my last workout',
        subtitle: 'What went well, what to watch, what to do next time',
        run: chat.askDebrief,
      },
    idle &&
      !!(S.routines || []).length && {
        icon: 'wrench',
        tint: 'var(--orange)',
        title: 'Improve a routine',
        subtitle: 'Pick one; the Coach works on just that',
        run: () => pickRoutine(chat),
      },
    community && {
      icon: 'person',
      tint: 'var(--teal)',
      title: 'Compare with others here',
      subtitle: 'Anonymous medians from this instance',
      run: showCohort,
    },
    {
      icon: 'history',
      tint: 'var(--blue)',
      title: 'Everything the Coach proposed',
      subtitle: 'Plans, suggestions and debriefs, kept',
      run: showHistory,
    },
    idle && {
      icon: 'clipboard',
      tint: 'var(--indigo)',
      title: 'Start a new plan',
      subtitle: 'A fresh plan from your answers; your workouts stay',
      run: chat.askNewPlan,
    },
    {
      icon: 'pencil',
      tint: 'var(--indigo)',
      title: 'Edit my answers',
      subtitle: 'Goal, days, equipment, limits',
      to: '/coach/intake?edit=1',
    },
    {
      icon: 'clock',
      tint: 'var(--purple)',
      title: 'Automatic reviews',
      subtitle: cadenceLabel(S.coach),
      run: cadenceSheet,
    },
    {
      icon: 'list',
      tint: 'var(--teal)',
      title: 'What the Coach sees',
      subtitle: 'Choose what it may read, and whether it may search the web',
      run: coachSeesSheet,
    },
    !DEMO && {
      icon: 'shield',
      tint: 'var(--green)',
      title: 'AI data sharing',
      subtitle: 'Who may see your training',
      run: aiConsentSheet,
    },
    canRevert(S) && {
      icon: 'reset',
      tint: 'var(--blue)',
      title: 'Undo the last Coach changes',
      run: chat.doRevert,
    },
  ]
  return rows.filter((r) => r !== false)
}
