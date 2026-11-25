// Folders for routines (Q11, Discord "Allow routine grouping into folders", D#858): one optional
// name on the routine, `folder`, and Plan lists them under it in a section that folds away.
// "Archive" (in English or the reader's language) starts folded, for last block's routines.
// No new model: a routine without the key is in no folder, and an older app keeps the key as it
// keeps any other it does not know. Which folders are open is this device's own (localStorage).

type FolderSlot = { folder?: string | null }

export const FOLDER_MAX = 40

/** A typed folder name as it is stored: trimmed, single spaces, at most FOLDER_MAX; '' for none. */
export function cleanFolder(v: unknown) {
  return (
    String(v ?? '')
      // oxlint-disable-next-line no-control-regex -- Control characters must be matched explicitly when sanitizing imported text.
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, FOLDER_MAX)
  )
}

export const folderOf = (r?: FolderSlot | null | undefined) => cleanFolder(r?.folder)

/** The folders in use, in the order Plan lists them (where their first routine sits). */
export function foldersOf(routines?: readonly FolderSlot[] | null | undefined) {
  const seen: string[] = []
  for (const r of routines || []) {
    const f = folderOf(r)
    if (f && !seen.some((x) => x.toLowerCase() === f.toLowerCase())) seen.push(f)
  }
  return seen
}

/**
 * The list cut into sections: the routines in no folder first, as one section with `folder: ''`,
 * then each folder with its routines, in the order of S.routines (so reordering in Edit still
 * decides). Folder names match without case: "Push" and "push" are one folder.
 */
export function groupRoutines<T extends FolderSlot>(routines?: readonly T[] | null | undefined) {
  const loose: T[] = []
  const groups = new Map<string, { folder: string; routines: T[] }>()
  for (const r of routines || []) {
    const f = folderOf(r)
    if (!f) {
      loose.push(r)
      continue
    }
    const key = f.toLowerCase()
    const group = groups.get(key)
    if (group) group.routines.push(r)
    else groups.set(key, { folder: f, routines: [r] })
  }
  return [{ folder: '', routines: loose }, ...groups.values()]
}

/** Whether a folder is the archive, which starts folded. */
export const isArchive = (name: unknown) => {
  const n = cleanFolder(name).toLowerCase()
  return !!n && (n === 'archive' || n === String('Archive').toLowerCase())
}

const KEY = 'og_plan_folders'
function readOpen(): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) || '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {}
  } catch {
    return {}
  }
}
/** Whether a folder shows its routines on this device: as last left, else open (the archive folded). */
export function folderOpen(name: unknown, saved = readOpen()) {
  const k = cleanFolder(name).toLowerCase()
  const value = saved[k]
  return typeof value === 'boolean' ? value : !isArchive(name)
}
export function setFolderOpen(name: unknown, open: unknown) {
  const saved = readOpen()
  saved[cleanFolder(name).toLowerCase()] = !!open
  try {
    localStorage.setItem(KEY, JSON.stringify(saved))
  } catch {
    /* not remembered then */
  }
}
