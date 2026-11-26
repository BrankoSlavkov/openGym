// A routines-library plan opened from a URL or QR code uses the same preview as a plan file. A plain
// module on the Solid confirm sheet (migration-plan.md, C2; was LibraryLink.tsx); the plan preview is
// still React (PlanFile.tsx, B8), called through react-sheet-parts.ts.
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import {
  fetchLibraryRoutine,
  authorFromEntries,
  type LibraryLink,
  type LibraryFetchOptions,
  type LibraryRoutineLink,
} from '../lib/library-link.ts'
import { planImportSheet } from './sheets/shared/react-sheet-parts.ts'

const ui = () => useUI.getState()

function openInBrowser(url: string) {
  try {
    window.open(url, '_blank', 'noopener,noreferrer')
  } catch {
    /* nothing to open with */
  }
}

const ERRORS = {
  offline: () => 'No signal, or the library is having a nap. The website has it too.',
  missing: () => 'That routine isn’t in the library anymore. The website might know where it went.',
  'bad-file': () => 'That routine came back scrambled. The website has the real thing.',
}

let last: { key: string | null; at: number } = { key: null, at: 0 }

async function indexAddress() {
  try {
    return (await import('../lib/routine-library.ts')).indexUrl()
  } catch {
    return null
  }
}

/**
 * Opens a library link: { kind: 'routine' } fetches and previews it, { kind: 'page' } opens the
 * website. Resolves true when the import sheet opened. `deps` is for tests.
 */
export async function openLibraryLink(
  link: LibraryLink | null | undefined,
  { fetchImpl = fetch, now = Date.now(), authorOf }: Omit<LibraryFetchOptions, 'unit'> & { now?: number } = {},
) {
  if (!link) return false
  const key = link.kind === 'routine' ? link.pageUrl : link.browserUrl
  if (last.key === key && now - last.at < 5000) return false
  last = { key, at: now }
  if (link.kind !== 'routine') {
    openInBrowser(link.browserUrl)
    return false
  }
  ui().toast('Fetching the routine…')
  const author =
    authorOf ||
    (async (l: LibraryRoutineLink) => {
      const lib = await import('../lib/routine-library.ts')
      const at = await indexAddress()
      return authorFromEntries(await lib.communityEntries({ url: at || undefined }), l, at)
    })
  try {
    const bundle = await fetchLibraryRoutine(link, {
      fetchImpl,
      unit: useStore.getState().S?.unit || 'kg',
      authorOf: author,
    })
    planImportSheet(bundle)
    return true
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? e.code : null
    // Loaded when needed: the Solid sheet brings its icons, which the first load goes without.
    const { confirmSheet } = await import('./sheets/ConfirmSheet.solid.tsx')
    confirmSheet({
      title: 'Couldn’t fetch that routine',
      message: (code === 'missing' || code === 'bad-file' ? ERRORS[code] : ERRORS.offline)(),
      confirmText: 'Open in browser',
      onConfirm: () => openInBrowser(link.browserUrl),
    })
    return false
  }
}
