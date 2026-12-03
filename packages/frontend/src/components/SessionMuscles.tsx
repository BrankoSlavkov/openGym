import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { sessionLoad, sessionLevels, MUSCLE_NAME } from '../lib/muscles.ts'
import {
  hasLoad,
  sessionMuscles,
  sessionRow,
  SESSION_ROWS as ROWS,
  tickKey,
  type SessionEntries,
} from './workout-pieces/session-muscles-core.ts'
import BodyMap from './BodyMap.tsx'
import { Button } from './ui.tsx'

// What the running session hits (#670): a tiny body in the workout header that lights up as sets
// are ticked, and a sheet behind it with the full map and done/planned sets per muscle. The
// header re-renders on every keystroke in a set row, so the load is worked out again only when
// the exercises or their ticks change, not when a weight is typed. The rules are
// workout-pieces/session-muscles-core.ts, shared with the Solid map (SessionMuscles.solid.tsx).

function useSessionLoad(entries: SessionEntries) {
  const key = tickKey(entries)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => sessionLoad(entries), [key])
}

/** The header button. Nothing at all until the session has a working set to show. */
export function SessionMapButton({ entries, body }: { entries: SessionEntries; body?: string }) {
  const load = useSessionLoad(entries)
  const levels = useMemo(() => sessionLevels(load), [load])
  if (!hasLoad(load.planned)) return null
  return (
    <button
      type="button"
      className="iconbtn whdr-map"
      data-session-map
      aria-label="What this session hits"
      title="What this session hits"
      onClick={sessionMusclesSheet}
    >
      <BodyMap className="bm-mini bm-session" levels={levels} body={body} />
    </button>
  )
}

// The sheet reads the live session itself, so a set ticked behind it (another device, another tab)
// shows up while it is open.
export function SessionMuscles({ close }: { close: () => void }) {
  const entries = useStore((s) => s.S.active?.entries)
  const body = useStore((s) => s.S.body)
  const load = useSessionLoad(entries)
  const levels = useMemo(() => sessionLevels(load), [load])
  const [all, setAll] = useState(false)
  const { done, planned } = load
  const muscles = sessionMuscles(load)
  return (
    <div className="sm-sheet">
      <div className="row between" style={{ marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>What this session hits</h3>
        <Button size="sm" variant="ghost" onClick={close}>
          Done
        </Button>
      </div>
      <BodyMap className="bm-session" levels={levels} body={body} />
      <div className="hm-legend sm-legend">
        <span className="hm-c l4" />
        Already worked
        <span className="hm-c l1" />
        Still to come
      </div>
      {(all ? muscles : muscles.slice(0, ROWS)).map((m) => {
        const d = done[m] || 0
        const p = planned[m]
        if (!p) return null
        const r = sessionRow(d, p)
        return (
          <div className="mrow" key={m} data-muscle-session={m}>
            <span className="nm">{MUSCLE_NAME[m]}</span>
            <span className="bar">
              <i style={{ width: r.width }} />
            </span>
            <span className="v sess" aria-label={r.label}>
              {r.text}
            </span>
          </div>
        )
      })}
      {muscles.length > ROWS && (
        <>
          <div style={{ height: 8 }} />
          <Button
            trailingIcon={all ? 'chevronUp' : 'chevronDown'}
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all ? 'Show less' : 'Show more'}
          </Button>
        </>
      )}
    </div>
  )
}

/** Opens the session's muscle sheet from the workout header. */
function sessionMusclesSheet() {
  return useUI.getState().openSheet((close) => <SessionMuscles close={close} />)
}
