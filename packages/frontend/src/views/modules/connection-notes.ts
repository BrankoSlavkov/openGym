// Settings → Modules: what is connected right now (scheduled Coach reviews), and the sentence for
// each connected module about to go off (was in Modules.tsx; migration-plan.md, C5).
import type { AppState } from '../../lib/domain-types.ts'

export interface Connections {
  coach?: boolean
}

export const connectionsOf = (S: AppState): Connections => {
  const cadence = S.coach?.cadence
  return { coach: !!S.coach?.consent?.agreedAt && !!cadence && cadence !== 'off' }
}

/** The sentence per module that is connected, for the modules about to go off. */
export function connectionNotes(ids: readonly string[], conn: Connections): string[] {
  const out: string[] = []
  for (const id of ids) {
    if (id === 'coach' && conn.coach)
      out.push('Scheduled Coach reviews take a break while the AI Coach is off. Your setup and chats stay.')
  }
  return out
}
