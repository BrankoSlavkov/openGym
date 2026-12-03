// The set menu's own sheets (set-menu-core.ts): the rest after one set, and its colour tag. Shared by
// the React menu (set-sheets.tsx) and the Solid one (set-sheets.solid.tsx); each hands in its menu
// sheets and how a tag's shape is drawn in front of its name.
import { supersetUnits, setSpanAt, type EffortKind } from '../../lib/history.ts'
import { pyramidRestFor } from '../../lib/pyramid.ts'
import { restSecFor, warmupRestSecFor, ownSetRest } from '../../lib/supersetFlow.ts'
import { REST_MAX, fmtRest } from '../../lib/duration.ts'
import { SET_TAGS, setTagOf, setTagName, withSetTag } from '../../lib/set-tags.ts'
import type { MenuSectionOf, MenuEntryOf } from '../../components/sheets/menu-model.ts'
import type { BlockCtx } from './block-ctx.ts'

/** What a menu sheet is opened with, `N` the framework's element type. */
export interface MenuData<N> {
  title?: N
  titleClass?: string
  subtitle?: N
  items?: MenuEntryOf<N>[]
  sections?: MenuSectionOf<N>[]
}

export type SetTagDef = (typeof SET_TAGS)[number]

/** Each framework's own pieces of the set menu. */
export interface SetMenuParts<N> {
  menuSheet: (opts: MenuData<N | string>) => unknown
  /** The tag's shape in its colour, drawn in place of a row's icon. */
  tagLead: (tag: SetTagDef) => N
  /** The tempo picker of one set. */
  tempoSheet: (opts: {
    title?: string
    value?: string | null
    clearLabel?: string
    onDone: (v: string | null) => void
  }) => unknown
  durationSheet: (opts: {
    title: string
    value: number
    max: number
    off: string
    onDone: (sec: number) => void
  }) => unknown
  effortPickerSheet: (
    kind: EffortKind,
    value: number | null,
    onPick: (v: number | null) => void,
    opts?: { cardio?: boolean },
  ) => unknown
  setNoteSheet: (entryIdx: number, setIdx: number, title?: string) => unknown
}

export function setSheetsWith<N>(ctx: BlockCtx, parts: SetMenuParts<N>) {
  const { S, entry, entryIdx, setRestAt, mutSet } = ctx
  // What a set rests without a rest of its own, as the flow works it out (restSecFor,
  // warmupRestSecFor), so the set menu can name it.
  const setRestDefault = (i: number) => {
    const all = S.active?.entries || []
    const unit = supersetUnits(all).find((u) => u.includes(entryIdx)) || [entryIdx]
    const work = restSecFor(all, unit, S.restSec, { idx: entryIdx, sec: pyramidRestFor(entry.target, entry.sets, i) })
    return warmupRestSecFor(entry, i, work, S.warmupRestSec)
  }
  const openSetRest = (i: number) => {
    const start = setSpanAt(entry.sets, i)[0]
    const own = ownSetRest(entry.sets[start])
    const dflt = `Default (${fmtRest(setRestDefault(start))})`
    parts.menuSheet({
      title: 'Rest after this set',
      items: [
        { icon: 'timer', label: dflt, on: own == null, onClick: setRestAt(start, null) },
        { icon: 'pause', label: 'No timer', on: own === 0, onClick: setRestAt(start, 0) },
        {
          icon: 'clock',
          label: 'Pick a time',
          on: (own ?? 0) > 0,
          onClick: () => {
            const save = (sec: number) => setRestAt(start, sec > 0 ? sec : 0)()
            parts.durationSheet({
              title: 'Rest after this set',
              value: own != null && own > 0 ? own : setRestDefault(start),
              max: REST_MAX,
              off: 'No timer',
              onDone: save,
            })
          },
        },
      ],
    })
  }
  // The colour tags to pick from: each with its shape and name, the one on the set ticked.
  const tagSheet = (i: number, title: string) => {
    const cur = setTagOf(entry.sets[i])?.id || null
    parts.menuSheet({
      title: 'Colour tag',
      subtitle: title,
      sections: [
        {
          items: [
            ...SET_TAGS.map((tag) => ({
              lead: parts.tagLead(tag),
              label: setTagName(tag.id),
              on: cur === tag.id,
              onClick: () => mutSet(i, (row) => withSetTag(row, tag.id)),
            })),
            cur && {
              icon: 'xmark',
              label: 'No tag',
              onClick: () => mutSet(i, (row) => withSetTag(row, null)),
            },
          ].filter(Boolean),
        },
      ],
    })
  }
  return { setRestDefault, openSetRest, tagSheet }
}
