import { supersetUnits, setSpanAt } from '../../lib/history.ts'
import { pyramidRestFor } from '../../lib/pyramid.ts'
import { restSecFor, warmupRestSecFor, ownSetRest } from '../../lib/supersetFlow.ts'
import { durationSheet } from '../../components/DurationWheel.tsx'
import { REST_MAX, fmtRest } from '../../lib/duration.ts'
import { menuSheet } from '../../sheets.tsx'
import { SET_TAGS, setTagOf, setTagName, withSetTag } from '../../lib/set-tags.ts'
import type { BlockCtx } from './block-ctx.ts'

// The set menu's own sheets (set-menu.ts): the rest after one set, and its colour tag.
export function setSheets(ctx: BlockCtx) {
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
    menuSheet({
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
            durationSheet({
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
    menuSheet({
      title: 'Colour tag',
      subtitle: title,
      sections: [
        {
          items: [
            ...SET_TAGS.map((tag) => ({
              lead: (
                <span className="settag big" style={{ '--tag': tag.color }}>
                  {tag.shape}
                </span>
              ),
              label: setTagName(tag.id),
              on: cur === tag.id,
              onClick: () => mutSet(i, (row) => withSetTag(row, tag.id)),
            })),
            cur && { icon: 'xmark', label: 'No tag', onClick: () => mutSet(i, (row) => withSetTag(row, null)) },
          ].filter(Boolean),
        },
      ],
    })
  }
  return { setRestDefault, openSetRest, tagSheet }
}
