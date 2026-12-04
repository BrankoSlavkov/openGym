// Sending a shared routine (components/routine-share/, migration-plan.md C7a; was in RoutineShare.tsx):
// the browser's share sheet or the clipboard, and the plan file for a routine too big for a link.
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { copyText } from '../../lib/clipboard.ts'
import { buildPlanBundle } from '../../lib/plan-share.ts'
import type { AppState, Routine } from '../../lib/domain-types.ts'

const toast = (m: string) => useUI.getState().toast(m)

const isDismissed = (e: unknown) => e instanceof Error && (e.name === 'AbortError' || /cancel/i.test(e.message))

/** The browser's share sheet where it has one, else the clipboard. */
export async function shareLink(url: string, text: string, title: string) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url })
      return
    } catch (e) {
      if (isDismissed(e)) return
    }
  }
  toast((await copyText(text + '\n' + url)) ? 'Link copied. Paste it to a friend.' : url)
}

/** Too long for a link: the routine alone as a plan file, the way the Plan menu exports one. */
export async function shareAsPlanFile(st: AppState, routine: Routine) {
  const bundle = buildPlanBundle({ ...st, routines: [routine], week: {}, programmes: {} }, routine.name || '')
  const json = JSON.stringify(bundle, null, 2)
  const name = 'repledger-routine-' + todayISO() + '.json'

  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
