import { componentStyles, styles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { CircuitResults } from '../CircuitCard.tsx'
import { Fragment, useEffect, useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { exUnitOf, exUnitTag, viewEntry } from '../../lib/ex-unit.ts'
import { EXIDX, isAssisted } from '../../lib/exercises.ts'
import { fmtDate, exerciseNameText, fmtVol, fmtWeight, fmtDur, durPart } from '../../lib/format.ts'
import { workoutVolume, sessionVolume, countsWarmups, sessionSections, setLabel, NOTE_MAX } from '../../lib/history.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { nav, closeThenNav } from '../../lib/nav.ts'
import { Thumb } from '../Media.tsx'
import WorkoutMediaSection from '../WorkoutMedia.tsx'
import { workoutSetVideos } from '../../lib/set-videos.ts'
import { workoutMediaOf } from '../../lib/media-refs.ts'
import Icon from '../Icon.tsx'
import { Button } from '../ui.tsx'
import { glyphOf } from '../../lib/glyphs.ts'
import { printWorkout } from '../../lib/report-print.ts'
import { formulaOf } from '../../lib/onerm.ts'
import { setTrendOn, setTrendsFor, lastTimeBefore, trendGlyph, trendLabel } from '../../lib/set-trend.ts'
import { setNoteOf } from '../../lib/set-notes.ts'
import { setTagOf, setTagName } from '../../lib/set-tags.ts'
import { entryDbLoad } from '../../lib/dumbbells.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { savedEntryRecords, liveRecordsOn } from '../../lib/set-records.ts'
import { RecordBadge } from '../SetRecord.tsx'
import { isWarmupRow, hasCompletedWork, isSideSet } from '../../lib/workout-model.ts'
import { entryTimes } from '../../lib/exercise-time.ts'
import { saveSessionAsRoutine, routineFromSession } from '../../lib/session-routines.ts'
import { shareRoutineSheet } from '../RoutineShare.tsx'
import { useSheetKeyboard, tappable } from '../../lib/use-sheet-keyboard.ts'
import { workoutFit, fitFileName } from '../../lib/fit-export.ts'
import { sameWorkout } from '../../lib/workout-date.ts'
import { editCompletedSession } from '../../lib/session-edit.ts'
import { stampWorkout } from '../../lib/sync-merge.ts'
import { workoutText } from '../../lib/workout-text.ts'
import ShareWorkout from '../ShareWorkout.tsx'
import { copyText } from '../../lib/clipboard.ts'
import { isOn } from '../../lib/modules.ts'
import type { SetRow, Workout, WorkoutEntry, Routine } from '../../lib/domain-types.ts'
import { confirmSheet } from './ConfirmSheet.tsx'
import { exerciseDetailSheet } from './ExerciseDetailSheet.tsx'
import { exerciseHistorySheet } from './ExerciseHistorySheet.tsx'
import { menuSheet } from './MenuSheet.tsx'
import { type CssVars, S, toast, ui, updateGet } from './shared/store.ts'
import { repeatWorkout } from './StartFlow.tsx'
import { workoutDateSheet, workoutDurationSheet } from './WorkoutEditSheets.tsx'

function WorkoutDetail({ w, close }: { w: Workout; close: () => void }) {
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  // The session note is editable here rather than only at the finish sheet: what you want to
  // record about a session is often clearer once you have looked at what you actually did.
  const [note, setNote] = useState(w.note || '')
  // A note written here is an edit of the saved workout, stamped for the sync to keep it over an
  // older copy of the same workout (stampWorkout) — and only when it changed, since a stamp
  // outranks what another device wrote since.
  const saveNote = () =>
    update((s) => {
      const rec = s.workouts.find((x) => sameWorkout(x, w))
      if (!rec) return
      const text = note.trim().slice(0, NOTE_MAX)
      if (text === (rec.note || '')) return
      if (text) rec.note = text
      else delete rec.note
      stampWorkout(rec)
    })
  // onBlur alone loses the note: Escape, the Android back gesture and swipe-to-dismiss all
  // close the sheet without ever moving focus out of the textarea. Flush on unmount too. The
  // ref is what makes that work — a cleanup closes over the note from its own render, which
  // is the empty string this started with.
  const latest = useRef(note)
  latest.current = note
  const initial = useRef(w.note || '')
  useEffect(
    () => () => {
      const text = latest.current.trim().slice(0, NOTE_MAX)
      if (text === initial.current) return
      update((s) => {
        const rec = s.workouts.find((x) => sameWorkout(x, w))
        if (!rec || text === (rec.note || '')) return // deleted from this very sheet, or already saved
        if (text) rec.note = text
        else delete rec.note
        stampWorkout(rec)
      })
    },
    [],
  )
  const nameOf = (e: WorkoutEntry) => {
    const ex = e.id ? EXIDX[e.id] : undefined
    return ex ? exerciseNameFor(ex) : e.n || e.id || ''
  }
  // How long each exercise took, from its ticks (lib/exercise-time.ts); none for a session logged without them.
  const times = entryTimes(w)
  // Tapping an exercise opens its history (Discord 'Improvement ideas'): from one session to the
  // curve it sits on, which is the question a past workout raises most often.
  // Each set as logged, with its arrow against the same set last time (#907, lib/set-trend.ts):
  // last time as the log stood before this workout, so an old one is never held against a later.
  const trendsOn = setTrendOn(st)
  // A per-side hold is one row per side: it says which, as a per-side lift does ("L 15×8 · R 15×7").
  const sideOfHold = (s: SetRow) =>
    (s.side === 'L' || s.side === 'R') && Number(s.sec) > 0 && !(Number(s.r) > 0) && !isSideSet(s) ? s.side : ''
  const detailSets = (e: WorkoutEntry) => {
    const ve = viewEntry(st, e)
    const last = trendsOn ? lastTimeBefore(st, w, e) : null
    const trends = last ? setTrendsFor(ve, viewEntry(st, { ...last, id: e.id }), { formula: formulaOf(st) }) : []
    // The same trophies the sets earned live (lib/set-records.ts), against the workouts before this one.
    const recs = liveRecordsOn(st) ? savedEntryRecords(st, w, e, { as: entryDbLoad(e), formula: formulaOf(st) }) : []
    const unit = exUnitOf(st, e.id)
    const shown = (ve.sets || []).map((s, j): [SetRow, number] => [s, j]).filter(([s]) => hasCompletedWork(s))
    if (!shown.length) return 'no sets'
    return shown.map(([s, j], k) => {
      const trend = trends[j]
      const rec = recs[j]
      const tag = setTagOf(s)
      const tagVars: CssVars | undefined = tag ? { '--tag': tag.color } : undefined
      return (
        <Fragment key={j}>
          {k > 0 && '  ·  '}
          <span className={'wd-set ' + stylex.props(componentStyles.wdSet).className}>
            {(sideOfHold(s) ? sideOfHold(s) + ' ' : '') + setLabel(e.id, s, e.target, speedUnitOf(st))}
            {trend && (
              <span
                className={'settrend inline ' + (trend.dir > 0 ? 'up' : trend.dir < 0 ? 'down' : 'same')}
                role="img"
                aria-label={trendLabel(trend, unit)}
                title={trendLabel(trend, unit)}
              >
                {trendGlyph(trend)}
              </span>
            )}
            {rec && rec.length > 0 && <RecordBadge kinds={rec} assisted={isAssisted(e.id)} />}
            {setNoteOf(s) && (
              <Icon
                name="note"
                className={'setnote-mark ' + stylex.props(styles.setnoteMark).className}
                role="img"
                aria-hidden="false"
                aria-label={`Note: ${setNoteOf(s)}`}
              />
            )}
            {tag && (
              <span className="settag" role="img" style={tagVars} aria-label={`Colour tag: ${setTagName(tag.id)}`}>
                {tag.shape}
              </span>
            )}
          </span>
        </Fragment>
      )
    })
  }
  // Every set's note of an entry, numbered the way the workout numbers its rows (warm-ups apart).
  const setNotesOf = (e: WorkoutEntry) =>
    (e.sets || [])
      .map((s, i) => ({ i, s }))
      .filter((x) => setNoteOf(x.s) && hasCompletedWork(x.s))
      .map(({ i, s }) => {
        const warm = isWarmupRow(s)
        const n = (e.sets || []).slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
        return {
          i,
          label: warm ? 'Warm-up' + ' ' + n : `Set ${s.side ? Math.ceil(n / 2) : n}`,
          note: setNoteOf(s),
        }
      })
  const entryRow = (e: WorkoutEntry, i: number) => {
    const ex = e.id ? EXIDX[e.id] : undefined
    const took = times[i] ?? 0
    // The row is not a button (card dismiss pass): the text opens the history, stretched over the row
    // (.tap-main), and the picture is its own button above it for the exercise's details.
    return (
      <div key={i} className="row wd-ex tap-host" style={{ alignItems: 'flex-start' }}>
        {ex && (
          <button
            type="button"
            className={'wd-thumb ' + stylex.props(styles.wdThumb).className}
            aria-label={nameIn(exerciseNameText(ex), 'Details')}
            aria-haspopup="dialog"
            onClick={() => exerciseDetailSheet(ex)}
          >
            <Thumb ex={ex} />
          </button>
        )}
        <button
          type="button"
          className="grow item-open tap-main"
          aria-haspopup="dialog"
          onClick={() => exerciseHistorySheet(e.id ?? '')}
        >
          <span className={`tt ${exerciseNameClass(ex)}`} style={{ fontWeight: 600 }}>
            {nameOf(e)}{' '}
            {w.prs && e.id != null && w.prs.includes(e.id) && (
              <span className="pr">
                <Icon name="trophy" />
                PR
              </span>
            )}
          </span>
          {/* An exercise in a unit of its own (#657) reads in it, and says which. */}
          <span className="ss">
            {detailSets(e)}
            {exUnitTag(st, e.id)}
          </span>
          {took > 0 && (
            <span className="small dim" style={{ marginTop: 3 }}>
              <Icon name="timer" style={{ fontSize: 'var(--fs-caption)', marginInlineEnd: 4, verticalAlign: '-1px' }} />
              {fmtDur(Math.max(took, 60000))}
            </span>
          )}
          {e.note && (
            <span className="small dim" style={{ marginTop: 3 }}>
              {e.notePin && (
                <Icon
                  name="pin"
                  style={{
                    fontSize: 'var(--fs-caption)',
                    marginInlineEnd: 4,
                    verticalAlign: '-1px',
                    color: 'var(--gold-ink)',
                  }}
                />
              )}
              {e.note}
            </span>
          )}
          {/* Each set's own note (lib/set-notes.ts), under the sets: "Set 2: grip slipped". */}
          {setNotesOf(e).map((n) => (
            <span key={n.i} className="small dim setnote-hist">
              <Icon name="note" />
              {n.label}: {n.note}
            </span>
          ))}
        </button>
        <Icon name="chevronRight" className="chev" style={{ alignSelf: 'center' }} />
      </div>
    )
  }
  // Exercises done as a superset stay together under a "Superset" label and one bar, the way the
  // routine editor shows them (Discord: "supersets aren't shown at all"). Adjacent entries with
  // the same tag, as in the workout itself; a workout finished before the tag was kept has none.
  const entryAt = (i: number) => {
    const e = (w.entries || [])[i]
    return e ? entryRow(e, i) : null
  }
  const entryRows = (units: number[][]) =>
    units.map((unit) => {
      if (unit.length < 2) return entryAt(unit[0] ?? -1)
      return (
        <div key={'ss' + unit[0]} className="wd-ss">
          <div className="ss-label">
            <Icon name="link" />
            Superset
          </div>
          {unit.map((i) => entryAt(i))}
        </div>
      )
    })
  // Copied with the note as it stands in the box, which may not be saved yet.
  const copyAsText = async () => {
    const rec = { ...(st.workouts.find((x) => sameWorkout(x, w)) || w), note: note.trim() }
    toast(
      (await copyText(
        workoutText(rec, { unit: st.unit, nameOf, speedUnit: speedUnitOf(st), warmups: countsWarmups(st), state: st }),
      ))
        ? 'Copied'
        : 'Could not copy',
    )
  }
  // A Garmin .fit activity (#447) of the saved record, for Garmin Connect's Import Data.
  const exportFit = () => {
    const rec = st.workouts.find((x) => sameWorkout(x, w)) || w
    let bytes: ReturnType<typeof workoutFit>
    try {
      bytes = workoutFit(rec, { unit: st.unit, version: __APP_VERSION__ })
    } catch {
      toast('Could not create the file')
      return
    }
    void saveFitFile(new Blob([bytes], { type: 'application/vnd.ant.fit' }), fitFileName(rec))
  }
  const saveAsPdf = () => {
    saveNote()
    const rec = { ...(st.workouts.find((x) => sameWorkout(x, w)) || w), note: note.trim() }
    void printWorkout(st, rec, { owner: useStore.getState().user?.name || '' })
  }
  const shareAsImage = () => shareWorkoutSheet(st.workouts.find((x) => sameWorkout(x, w)) || w)
  // A combined session's entries carry a `rid`; group them into per-routine sections in merge
  // order, with each section's supersets paired inside it (sessionSections, which "Copy as text"
  // reads the workout through too). A legacy single-routine workout (one routineIds, or no rid
  // anywhere) renders flat.
  // The note lives in a textarea that only writes on blur, and moving the workout re-keys a
  // legacy record — so whatever leaves this sheet flushes it first and stops the unmount hook
  // writing it a second time.
  const flushNote = () => {
    saveNote()
    initial.current = latest.current.trim().slice(0, NOTE_MAX)
  }
  const saveAsRoutine = () =>
    confirmSheet({
      title: 'Save as routine?',
      message: 'Create an independent routine from these exercise targets. Your workout history is kept.',
      confirmText: 'Save',
      onConfirm: () => {
        let id: ReturnType<typeof saveSessionAsRoutine> | undefined
        try {
          id = updateGet((s) => saveSessionAsRoutine(s, w, w.name))
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e))
          return
        }
        close()
        nav('/plan/r/' + id)
      },
    })
  // "Do the workout I just did": the session as a routine (the one Save as routine makes, never
  // saved here) behind a link (components/RoutineShare.tsx).
  const shareWithFriend = () => {
    let routine: Routine
    try {
      routine = routineFromSession(w, w.name, st.routines)
    } catch {
      toast('Nothing to share in this one.')
      return
    }
    shareRoutineSheet(routine)
  }
  // Matched the way the edits above are, not by id: a workout from before ids has none, and
  // filtering on `x.id !== undefined` took every other one of them with it.
  const deleteWorkout = () =>
    confirmSheet({
      title: 'Delete workout?',
      message:
        'This removes it from your history for good.' + mediaGoesToo(S().workouts.find((x) => sameWorkout(x, w))),
      confirmText: 'Delete',
      danger: true,
      onConfirm: () => {
        update((s) => {
          s.workouts = s.workouts.filter((x) => !sameWorkout(x, w))
        })
        close()
        toast('Workout deleted')
      },
    })
  // The once-in-a-while things, in one menu over this sheet: when it happened, keeping it as a
  // routine, getting it out of the app (on paper: the browser's print dialog; a .fit file to
  // export to Garmin Connect), and Delete on its own at the end.
  const openOptions = () => {
    flushNote()
    menuSheet({
      title: w.name,
      sections: [
        {
          items: [
            { icon: 'calendar', label: 'Change date & time', onClick: () => workoutDateSheet(w, close) },
            { icon: 'stopwatch', label: 'Change duration', onClick: () => workoutDurationSheet(w, close) },
            { icon: 'plus', label: 'Save as routine', onClick: saveAsRoutine },
          ],
        },
        {
          title: 'Share',
          items: [
            {
              icon: 'person',
              label: 'Share with a friend',
              sub: 'As a routine they can do too',
              onClick: shareWithFriend,
            },
            // The share card is part of Motivation (Settings → Modules).
            isOn(st, 'motivation') && { icon: 'share', label: 'Share as image', onClick: shareAsImage },
            { icon: 'copy', label: 'Copy as text', onClick: copyAsText },
            { icon: 'note', label: 'Save as PDF', onClick: saveAsPdf },
            { icon: 'download', label: 'Export as .fit file', onClick: exportFit },
          ],
        },
        { items: [{ icon: 'trash', label: 'Delete workout', danger: true, onClick: deleteWorkout }] },
      ],
    })
  }
  const groups = sessionSections(w.entries)
  const grouped = groups.length > 1 || (groups[0] && groups[0].rid && (w.routineIds || []).length > 1)
  return (
    <>
      <h3>{w.name}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {[
          fmtDate(w.d, true),
          ...durPart(Number(w.end) - Number(w.start)),
          fmtVol(sessionVolume(w, st), st.unit),
          ...(w.bw ? [fmtWeight(w.bw, st.unit)] : []),
        ].join(' · ')}
      </div>
      {/* Circuits, AMRAPs, EMOMs and intervals: the score and the round times (lib/circuit.ts). */}
      <CircuitResults w={w} />
      {grouped
        ? groups.map((g) => {
            const r = g.rid ? st.routines.find((x) => x.id === g.rid) : null
            const items = g.items.map((i) => (w.entries || [])[i]).filter((e): e is WorkoutEntry => !!e)
            const setN = items.reduce((n, e) => n + (e.sets || []).filter((s) => s.done && !isWarmupRow(s)).length, 0)
            const vol = workoutVolume({ entries: items }, { warmups: countsWarmups(st) })
            return (
              <div key={g.rid || '__none'}>
                <div
                  className="row between"
                  style={{ margin: '2px 0 8px', paddingBottom: 6, borderBottom: '1px solid var(--sep)' }}
                >
                  <div className="row" style={{ gap: 7, fontWeight: 600 }}>
                    {r && <Icon name={glyphOf(r.emoji)} />}
                    {r ? r.name : 'Freestyle'}
                  </div>
                  <div className="small dim">
                    {`${setN} sets`} · {fmtVol(vol, st.unit)}
                  </div>
                </div>
                {entryRows(g.units)}
              </div>
            )
          })
        : entryRows(groups[0]?.units || [])}
      {/* Progress photos and form-check videos: added and removed right here, on the saved record. */}
      <WorkoutMediaSection w={w} />
      <div className="small muted" style={{ margin: '4px 0 6px' }}>
        Session note
      </div>
      <textarea
        ref={noteRef}
        className="input"
        rows={2}
        maxLength={NOTE_MAX}
        value={note}
        data-tour="wd-note"
        placeholder="How the session went as a whole."
        onFocus={onNoteFocus}
        onChange={(e) => setNote(e.target.value)}
        onBlur={saveNote}
      />
      <div style={{ height: 14 }} />
      {st.active && <p className="small muted">Finish the current workout first.</p>}
      {/* The editor starts from the record as it is, so a note typed here goes in first — the same
        flush the date row does, and the unmount hook then has nothing left to write over it. */}
      <Button
        icon="pencil"
        data-tour="wd-edit"
        disabled={!!st.active}
        onClick={() => {
          flushNote()
          try {
            update((state) => {
              editCompletedSession(state, w)
            })
            closeThenNav(close, '/workout')
          } catch (error) {
            toast(error instanceof Error ? error.message : String(error))
          }
        }}
      >
        Edit workout
      </Button>
      <div style={{ height: 8 }} />
      {/* The same exercises again, today, as a new session (#58): the rows read what was logged
        in this workout. The record itself stays as it is. */}
      <Button
        icon="reset"
        disabled={!!st.active}
        onClick={() => {
          flushNote()
          repeatWorkout(w, close)
        }}
      >
        Repeat today
      </Button>
      <div style={{ height: 10 }} />
      {/* Everything else a past workout can do, once in a while each, behind one row (v1.4.4): it
        used to be eight more buttons down the sheet. */}
      <div className="list menu-list">
        <div
          className="item menu-item menu-more"
          data-tour="wd-options"
          aria-haspopup="dialog"
          {...tappable(openOptions)}
        >
          <span className="lrow-i">
            <Icon name="more" />
          </span>
          <div className="grow">
            <div className="tt">Workout options</div>
            <div className="ss">Date, duration, share, export, delete</div>
          </div>
          <Icon name="chevronRight" className="menu-chev" />
        </div>
      </div>
    </>
  )
}
// The workout as a picture (#453, redone in 1.4.5): "Share" on the finish summary and "Share as
// image" in a past workout's options open components/ShareWorkout.tsx: four templates, your own
// photo, a switch per element, story, 4:5 or square.
export const shareWorkoutSheet = (w: Workout) => ui().openSheet((close) => <ShareWorkout w={w} close={close} />)
// The .fit file goes out the way a backup does: a download.
async function saveFitFile(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
  toast('Saved. Garmin Connect can take it from here.')
}
// The sentence a workout's Delete adds when its photos and videos go with it — every file the
// record lists, shown or not. Empty when it has none.
export function mediaGoesToo(rec: Workout | null | undefined) {
  // Its sets' form videos too (lib/set-videos.ts): they go with their sets.
  const n = workoutMediaOf(rec, Infinity).length + workoutSetVideos(rec).length
  return n
    ? ' ' + (n === 1 ? 'Its photo or video is deleted with it.' : `Its ${n} photos or videos are deleted with it.`)
    : ''
}
export const workoutDetailSheet = (w: Workout) => ui().openSheet((close) => <WorkoutDetail w={w} close={close} />)
