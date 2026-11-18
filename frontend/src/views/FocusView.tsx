// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { TempoTag, tempoGuideSheet } from '../components/Tempo.tsx'
import { tempoOf, guideReps } from '../lib/tempo.ts'
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exOr } from '../lib/exercises.ts'
import { clampIncline, INCLINE_MAX, INCLINE_STEP, clampLevel, LEVEL_MAX, cardioCol } from '../lib/incline.ts'
import { exerciseNameClass, exerciseNameFor } from '../lib/exercise-name.ts'
import { fmtDate, fmtNum, fmtPlate, exerciseNameText } from '../lib/format.ts'
import { EFFORT, effortOf, modeOf } from '../lib/history.ts'
import { lastEntryFor, pinnedNoteFor, setsRepsOf } from '../lib/history.ts'
import { effortColor, rirOf } from '../lib/effort.ts'
import { progressionGuidance } from '../lib/progression-copy.ts'
import {
  addCluster,
  addDrop,
  addSideCluster,
  addSideDrop,
  clustersOf,
  dropsOf,
  isClusterSet,
  isFailureSet,
  isSideSet,
  isWarmupRow,
  nextBurstReps,
  toggleFailure,
  nextDropWeight,
  setClusterAt,
  setDropAt,
  setSideClusterAt,
  setSideDropAt,
  setSideField,
} from '../lib/workout-model.ts'
import { weightIncrement, stepWeight } from '../lib/progression.ts'
import { speedUnitOf, toSpeed, fromSpeed } from '../lib/speed.ts'
import {
  effortPickerSheet,
  exerciseDetailSheet,
  exerciseHistorySheet,
  exerciseNoteSheet,
  menuSheet,
  barWeightSheet,
} from '../sheets.tsx'
import { baseWeightFor, inventoryFor, loadKindFor, rowLoad } from '../lib/plates.ts'
import { usesBar } from '../lib/bar.ts'
import { plateText } from '../lib/plate-text.ts'
import { ownedWeightsFor, stepOwned } from '../lib/dumbbells.ts'
import { sessionGymView } from '../lib/gym-inventory.ts'
import { exView } from '../lib/ex-unit.ts'
import Icon from '../components/Icon.tsx'
import { BandChips } from '../components/Bands.tsx'
import { usesBands, setBandsOf, toggleSetBand } from '../lib/bands.ts'
import Glyph from '../components/Glyph.tsx'
import { Button, Stepper } from '../components/ui.tsx'
import { sx } from '../lib/sx.ts'
import { styles as x } from './FocusView.styles.ts'
import { youtubeSearchUrl } from '../lib/youtube.ts'
import { openExternal } from '../components/CustomMedia.tsx'
import { isOn } from '../lib/modules.ts'
import CardioEffortChip from '../components/CardioEffortChip.tsx'

const firstIncomplete = (entry) => {
  const index = entry.sets.findIndex((set) => !set.done)
  return index < 0 ? Math.max(0, entry.sets.length - 1) : index
}

const clampSet = (entry, index) => Math.min(Math.max(index, 0), Math.max(0, entry.sets.length - 1))

const supersetSequence = (entries, unit) => {
  const rounds = Math.max(0, ...unit.map((index) => entries[index]?.sets?.length || 0))
  return Array.from({ length: rounds }, (_, setIdx) =>
    unit.filter((entryIdx) => entries[entryIdx]?.sets?.[setIdx]).map((entryIdx) => ({ entryIdx, setIdx })),
  ).flat()
}

const toggleWarmup = (row) => {
  const next = { ...row }
  if (isWarmupRow(next)) {
    delete next.phase
    delete next.warmup
  } else {
    next.phase = 'warmup'
    // A warm-up is never taken to failure (isFailureSet ignores it anyway); dropping the mark
    // keeps it from coming back if the row is made a work set again.
    delete next.failure
  }
  return next
}

const addDropTo = (row, target) => {
  if (isSideSet(row)) return addSideDrop(row, target?.intensifier?.pct)
  const drops = dropsOf(row).length ? dropsOf(row) : row.drops || []
  const base = drops.at(-1)?.w ?? row.w ?? 0
  return addDrop(row, { w: nextDropWeight(base, target?.intensifier?.pct), r: row.r || 0 })
}

const addBurstTo = (row, restSec) => {
  if (isSideSet(row)) return addSideCluster(row, restSec)
  const clusters = clustersOf(row).length ? clustersOf(row) : row.clusters || []
  const reps = nextBurstReps(clusters.at(-1)?.r ?? row.r ?? 0)
  return { ...addCluster(row, { r: reps, restSec }), r: (row.r || 0) + reps }
}

function Prescription({ entry, setIdx, unit, fallbackRest, children }) {
  const target = entry.target || {}
  const reps = target.repsMin > 0 ? `${target.repsMin}–${target.reps}` : target.reps > 0 ? String(target.reps) : ''
  const load =
    target.weight > 0
      ? `@ ${fmtNum(target.weight)}${target.weightMax > target.weight ? `–${fmtNum(target.weightMax)}` : ''} ${unit}`
      : ''
  const rpe =
    target.rpeMin > 0
      ? `RPE ${fmtNum(target.rpeMin)}${target.rpeMax > target.rpeMin ? `–${fmtNum(target.rpeMax)}` : ''}`
      : ''
  // An exercise on 'No timer' (restOff) shows no rest, whatever the default is.
  const rest =
    target.restOff === true
      ? ''
      : target.restSec > 0
        ? `Rest ${target.restSec}s`
        : fallbackRest > 0
          ? `Rest ${fallbackRest}s`
          : ''
  const badges = [reps && `${reps} Reps`, load, rpe, rest, target.tempo].filter(Boolean)

  return (
    <div {...sx('focus-prescription', x.prescription)}>
      <span {...sx('focus-badge', x.badge, x.progress)}>
        {setIdx + 1}/{entry.sets.length}
      </span>
      {badges.map((label) => (
        <span {...sx('focus-badge', x.badge)} key={label}>
          {label}
        </span>
      ))}
      {children}
    </div>
  )
}

function PlanBadge({ entry, mode }) {
  const planned = entry.planned && mode !== 'cardio' ? entry.planned : null
  if (!planned) return null
  const today = entry.target || {}
  const todaySets = today.sets || planned.sets || 1
  const inPlan =
    mode === 'time'
      ? today.sec == null || today.sec === planned.sec
      : today.reps == null ||
        (planned.repsMin > 0
          ? today.reps >= planned.repsMin && today.reps <= planned.reps
          : today.reps === planned.reps)
  if (todaySets === (planned.sets || 1) && inPlan)
    return entry.carried ? (
      <span {...sx('focus-badge plan', x.badge, x.badgePlan)}>reps from your last session</span>
    ) : null
  return <span {...sx('focus-badge plan', x.badge, x.badgePlan)}>{`Plan: ${setsRepsOf({ ...planned, mode })}`}</span>
}

function PlateBadge({ S, entry, set }) {
  if (!isOn(S, 'plates')) return null // Settings → Modules: Plates and warm-ups off
  if (modeOf({ ...(entry.target || {}), id: entry.id }) !== 'reps') return null
  const base = baseWeightFor(S, entry.id)
  const load = rowLoad(loadKindFor(S, { ...(entry.target || {}), id: entry.id }), set.w, base, inventoryFor(S))
  if (!load) return null
  // One set at a time here, so the bar it counts with is always named (lib/plate-text.ts).
  const text = plateText(load, { unit: S.unit, base, first: true, bar: usesBar(entry.id) })
  return (
    <span {...sx('focus-badge plate', x.badge)}>
      <Icon name="plate" {...sx(null, x.badgeIcon)} />
      {text}
      {load.missing > 0 && (
        <>
          {' '}
          · <span {...sx(null, x.short)}>{`${fmtPlate(load.missing) + ' ' + S.unit} short`}</span>
        </>
      )}
    </span>
  )
}

export default function FocusView({
  entryIdx,
  unit,
  onToggle,
  onToggleSide,
  onField,
  onMutateSet,
  onStartTimed,
  onAddSet,
  onAddWarmup,
  onRemoveSetAt,
  onProgressionSettings,
  onSwap,
  onRemoveExercise,
  onNoProg,
  busy,
  onSelectEntry,
  onAdvanceUnit,
  onPairPrev,
  onPairNext,
  onUnpair,
  pointerEpoch,
}) {
  // In the exercise's own weight unit when it has one (#657); the parent stores every change back.
  const live = useStore((state) => state.S)
  const S = exView(sessionGymView(live), live.active.entries[entryIdx]?.id)
  const speedUnit = speedUnitOf(S)
  const entry = S.active.entries[entryIdx]
  const ex = exOr(entry.id)
  const last = lastEntryFor(S, entry.id)
  const pinnedNote = pinnedNoteFor(S, entry.id)
  const guidance = progressionGuidance(entry.plan)
  // Exercise operations use indexes, so their local-only epoch discards stale pointers instead
  // of letting a moved, removed, or newly inserted entry inherit one.
  const [pointerState, setPointerState] = useState(() => ({ epoch: pointerEpoch, pointers: new Map() }))
  const pointers = pointerState.epoch === pointerEpoch ? pointerState.pointers : new Map()
  const stored = pointers.get(entryIdx)
  const setIdx = clampSet(entry, Number.isInteger(stored) ? stored : firstIncomplete(entry))
  const set = entry.sets[setIdx]
  const firstOpenSet = firstIncomplete(entry)
  const locked = !set.done && setIdx > firstOpenSet
  const readOnly = set.done || locked
  // A done or locked set greys its numbers (FocusView.styles numDim); steppers right in the set
  // or a side sit 12px below what's above them, the ones in a drop or burst row take small labels.
  const numClassName = readOnly ? sx(null, x.numDim).className : ''
  const stp = { wrapClassName: sx(null, x.stepper).className, numClassName }
  const stpExtra = { labelClassName: sx(null, x.extraLabel).className, numClassName }
  const mode = modeOf({ ...(entry.target || {}), id: entry.id })
  const effort = effortOf(S)
  const effortField = EFFORT[effort]?.f
  const effortValue = effortField ? (set[effortField] ?? null) : null
  const effortTint = effortValue == null ? null : effortColor(rirOf({ [effortField]: effortValue }))
  const loadStep = weightIncrement({ ...(entry.target || {}), id: entry.id }, S.unit)
  // Bell to bell over the dumbbells you own, when the profile lists them (issue #376).
  const owned = mode === 'reps' ? ownedWeightsFor(S, { ...(entry.target || {}), id: entry.id }) : null
  const stepLoad = owned ? (v, _step, dir) => stepOwned(owned, v, dir) : stepWeight
  const selectSet = (index) =>
    setPointerState((current) => {
      const next = new Map(current.epoch === pointerEpoch ? current.pointers : [])
      next.set(entryIdx, clampSet(entry, index))
      return { epoch: pointerEpoch, pointers: next }
    })
  // Holds that run themselves (lib/auto-holds.js): the set on screen follows the one the chain is
  // counting in or holding, which no tap here moved to.
  const autoAt = useUI((s) => {
    const o = s.countIn?.owner || (s.work?.auto ? s.work.owner : null)
    return o && o.idx === entryIdx ? o.i : null
  })
  useEffect(() => {
    if (autoAt != null && autoAt !== setIdx) selectSet(autoAt)
  }, [autoAt])
  const sequence = unit.length > 1 ? supersetSequence(S.active.entries, unit) : []
  const sequenceIdx = sequence.findIndex((item) => item.entryIdx === entryIdx && item.setIdx === setIdx)
  const clearPointer = (index) =>
    setPointerState((current) => {
      if (current.epoch !== pointerEpoch) return { epoch: pointerEpoch, pointers: new Map() }
      if (!current.pointers.has(index)) return current
      const next = new Map(current.pointers)
      next.delete(index)
      return { epoch: pointerEpoch, pointers: next }
    })
  const selectSequence = (index) => {
    const item = sequence[index]
    if (!item) return
    setPointerState((current) => {
      const next = new Map(current.epoch === pointerEpoch ? current.pointers : [])
      next.set(item.entryIdx, item.setIdx)
      return { epoch: pointerEpoch, pointers: next }
    })
    onSelectEntry(item.entryIdx)
  }
  const drops = dropsOf(set).length ? dropsOf(set) : Array.isArray(set.drops) ? set.drops : []
  const bursts = clustersOf(set).length ? clustersOf(set) : Array.isArray(set.clusters) ? set.clusters : []

  const sideFields = (side) => {
    const sideSet = set.sides[side]
    const change = (field, value) => onMutateSet(setIdx, (row) => setSideField(row, side, field, value))
    const sideDrops = dropsOf(sideSet).length ? dropsOf(sideSet) : Array.isArray(sideSet.drops) ? sideSet.drops : []
    const sideBursts = clustersOf(sideSet).length
      ? clustersOf(sideSet)
      : Array.isArray(sideSet.clusters)
        ? sideSet.clusters
        : []
    return (
      <section {...sx(null, x.side)} data-focus-side={side}>
        <div {...sx(null, x.sideHeader)}>
          <strong>{side === 'L' ? 'Left' : 'Right'}</strong>
          <button
            aria-label={side === 'L' ? 'Complete left side' : 'Complete right side'}
            {...sx(null, x.sideCheck, sideSet.done && x.sideCheckDone)}
            onClick={() =>
              onToggleSide(
                setIdx,
                side,
                !sideSet.done && (set.sides.L.done || set.sides.R.done) ? onProgress : undefined,
              )
            }
          >
            <Icon name="check" />
          </button>
        </div>
        <Stepper
          {...stp}
          label={`Load (${S.unit})`}
          ariaLabel="load"
          value={sideSet.w || 0}
          step={loadStep}
          onStep={stepLoad}
          disabled={readOnly || sideSet.done}
          onChange={(value) => change('w', value)}
        />
        <Stepper
          {...stp}
          label="Reps"
          ariaLabel="reps"
          value={sideSet.r || 0}
          step={1}
          decimal={false}
          disabled={readOnly || sideSet.done}
          onChange={(value) => change('r', value)}
        />
        <div {...sx(null, x.extras)}>
          {sideDrops.map((drop, index) => (
            <div {...sx('focus-extra', x.extra)} key={`drop-${index}`}>
              <span {...sx(null, x.extraName)}>{`Drop ${index + 1}`}</span>
              <Stepper
                {...stpExtra}
                label="Load"
                ariaLabel="load"
                value={drop.w || 0}
                step={loadStep}
                onStep={stepLoad}
                disabled={readOnly || sideSet.done}
                onChange={(value) => onMutateSet(setIdx, (row) => setSideDropAt(row, side, index, { w: value }))}
              />
              <Stepper
                {...stpExtra}
                label="Reps"
                ariaLabel="reps"
                value={drop.r || 0}
                step={1}
                decimal={false}
                disabled={readOnly || sideSet.done}
                onChange={(value) => onMutateSet(setIdx, (row) => setSideDropAt(row, side, index, { r: value }))}
              />
            </div>
          ))}
          {sideBursts.map((burst, index) => (
            <div {...sx('focus-extra', x.extra)} key={`burst-${index}`}>
              <span {...sx(null, x.extraName)}>
                {set.cluster === true ? `Mini-set ${index + 1}` : `Burst ${index + 1}`}
              </span>
              <Stepper
                {...stpExtra}
                label="Reps"
                ariaLabel="reps"
                value={burst.r || 0}
                step={1}
                decimal={false}
                disabled={readOnly || sideSet.done}
                onChange={(value) => onMutateSet(setIdx, (row) => setSideClusterAt(row, side, index, value))}
              />
              <span className="dim small">{burst.restSec}s</span>
            </div>
          ))}
        </div>
      </section>
    )
  }

  const onProgress = ({ unitDone }) => {
    const active = useStore.getState().S.active
    if (!active) return
    if (unitDone) {
      onAdvanceUnit()
      const nextEntryIdx = useStore.getState().S.active?.cur
      if (nextEntryIdx !== entryIdx) clearPointer(nextEntryIdx)
    } else if (unit.length === 1) selectSet(setIdx + 1)
    else clearPointer(active.cur)
  }

  const complete = () => {
    if (!isSideSet(set)) return onToggle(setIdx, onProgress)
    const sides = set.done ? ['L', 'R'] : ['L', 'R'].filter((side) => !set.sides[side].done)
    sides.forEach((side, index) => onToggleSide(setIdx, side, index === sides.length - 1 ? onProgress : undefined))
  }

  const openEffort = () => effortPickerSheet(effort, effortValue, (value) => onField(setIdx, effortField, value))

  // One more set, or a warm-up in front, like the Cards layout's buttons (Discord: "how do I add an
  // extra set?"). The set on screen goes back to the next one to do, which is the new set once the
  // others are done; a stored pointer would also sit on the wrong row after a warm-up goes in front.
  const addRow = (add) => () => {
    add()
    clearPointer(entryIdx)
  }
  // Laid out like the Cards layout's menu (Workout.tsx): what you do mid-set first, the rest under
  // More, Remove last. Details is the ⓘ beside the ⋯ in the card's header, so it is not here twice.
  const openExerciseMenu = () =>
    menuSheet({
      title: exerciseNameFor(exOr(entry.id)),
      // Title-cased like the card's own heading and the Cards layout's menu, not the stored lower case.
      titleClass: exerciseNameClass(exOr(entry.id)),
      sections: [
        {
          items: [
            { icon: 'plus', label: 'Add set', onClick: addRow(onAddSet) },
            { icon: 'sunrise', label: 'Add warm-up set', onClick: addRow(onAddWarmup) },
            {
              icon: 'note',
              label: entry.note ? 'Edit note' : 'Add note',
              onClick: () => exerciseNoteSheet(entryIdx),
            },
            { icon: 'swap', label: 'Swap exercise', onClick: onSwap, disabled: busy },
            { icon: 'history', label: 'History', onClick: () => exerciseHistorySheet(entry.id) },
          ],
        },
        {
          more: [
            {
              title: 'Exercise',
              items: [
                onProgressionSettings && {
                  icon: 'slider',
                  label: 'Exercise settings',
                  sub: 'Sets, reps, rest, progression',
                  onClick: onProgressionSettings,
                },
                mode === 'reps' && {
                  icon: 'plate',
                  label: 'Plate loading',
                  onClick: () => barWeightSheet(entry.id, { ...(entry.target || {}), id: entry.id }),
                },
                youtubeSearchUrl(exOr(entry.id)) && {
                  icon: 'play',
                  label: 'Watch on YouTube',
                  sub: 'Opens a search for good form',
                  onClick: () => openExternal(youtubeSearchUrl(exOr(entry.id))),
                },
              ],
            },
            {
              title: 'Order and supersets',
              items: [
                onPairPrev && { icon: 'link', label: 'Make superset with previous', onClick: onPairPrev },
                onPairNext && { icon: 'link', label: 'Make superset with next', onClick: onPairNext },
              ],
            },
            {
              title: 'This session',
              items: [
                onNoProg && {
                  icon: 'chartLineSlash',
                  label: 'Don’t count for progression',
                  sub: 'This exercise, this session only',
                  on: entry.noProg === true,
                  onClick: () => onNoProg(entry.noProg !== true),
                },
              ],
            },
          ],
        },
        {
          items: [{ icon: 'trash', label: 'Remove exercise', onClick: onRemoveExercise, danger: true, disabled: busy }],
        },
      ],
    })

  // In the same order as the Cards layout's set menu: effort, then what goes on top of the set,
  // the phase under More, Delete last.
  const openSetMenu = () =>
    menuSheet({
      title: `Set ${setIdx + 1}`,
      sections: [
        {
          items: [
            !isWarmupRow(set) &&
              mode !== 'cardio' && {
                icon: 'gauge',
                label: 'Taken to failure',
                sub: 'Nothing left in the tank',
                on: isFailureSet(set),
                onClick: () => onMutateSet(setIdx, toggleFailure),
              },
            // Cardio rates in RPE from here, as in the list's set menu (Workout.tsx): no column to spare.
            !isWarmupRow(set) &&
              mode === 'cardio' && {
                icon: 'gauge',
                label: 'How hard it felt',
                sub: set.rpe != null ? EFFORT.rpe.hd + ' ' + fmtNum(set.rpe) : 'Not rated yet',
                onClick: () =>
                  effortPickerSheet('rpe', set.rpe ?? null, (value) => onField(setIdx, 'rpe', value), { cardio: true }),
              },
            {
              icon: 'arrowDown',
              label: 'Add drop set',
              onClick: () => onMutateSet(setIdx, (row) => addDropTo(row, entry.target)),
            },
            {
              icon: 'bolt',
              label: 'Add burst',
              onClick: () =>
                onMutateSet(setIdx, (row) =>
                  addBurstTo(
                    row,
                    ['restpause', 'cluster'].includes(entry.target?.intensifier?.type)
                      ? entry.target.intensifier.restSec
                      : S.restPauseSec || 15,
                  ),
                ),
            },
          ],
        },
        {
          more: [
            {
              items: [
                {
                  icon: 'flame',
                  label: isWarmupRow(set) ? 'Mark as work set' : 'Mark as warm-up',
                  onClick: () => onMutateSet(setIdx, toggleWarmup),
                },
              ],
            },
          ],
        },
        {
          items: [
            {
              icon: 'trash',
              label: 'Delete set',
              danger: true,
              disabled: entry.sets.length <= 1,
              onClick: () => onRemoveSetAt(setIdx),
            },
          ],
        },
      ],
    })

  return (
    <div {...sx(null, x.view)} data-testid="focus-view">
      <div {...sx('focus-card', x.card)}>
        {unit.length > 1 && (
          <div {...sx('focus-superset-inline', x.supersetInline)}>
            <Icon name="reset" {...sx(null, x.supersetIcon)} />
            <strong {...sx(null, x.supersetName)}>
              Superset: {unit.map((index) => exerciseNameFor(exOr(S.active.entries[index].id))).join(' + ')}
            </strong>
            <span {...sx(null, x.supersetRound)}>
              {`Round ${setIdx + 1}`} · {`Exercise ${unit.indexOf(entryIdx) + 1} of ${unit.length}`}
            </span>
            <Button
              {...sx(null, x.supersetBtn)}
              size="xs"
              variant="ghost"
              icon="link"
              aria-label="Unpair"
              onClick={onUnpair}
            >
              Unpair
            </Button>
            <div {...sx(null, x.supersetNav)}>
              <button
                {...sx(null, x.supersetNavBtn)}
                aria-label="Previous superset set"
                disabled={sequenceIdx <= 0}
                onClick={() => selectSequence(sequenceIdx - 1)}
              >
                <Icon name="chevronLeft" />
              </button>
              <button
                {...sx(null, x.supersetNavBtn)}
                aria-label="Next superset set"
                disabled={sequenceIdx < 0 || sequenceIdx >= sequence.length - 1}
                onClick={() => selectSequence(sequenceIdx + 1)}
              >
                <Icon name="chevronRight" />
              </button>
            </div>
          </div>
        )}
        <header {...sx(null, x.cardHeader)}>
          <h2 {...sx(exerciseNameClass(ex), x.title)}>{exerciseNameFor(ex)}</h2>
          <button className="iconbtn" aria-label="Details" onClick={() => exerciseDetailSheet(ex)}>
            <Icon name="info" />
          </button>
          {isWarmupRow(set) && <Glyph icon="flame" emoji="🔥" {...sx(null, x.warmup)} label="Warm-up" />}
          {isFailureSet(set) && (
            <span {...sx('focus-failure', x.failure)} role="img" aria-label="Taken to failure">
              F
            </span>
          )}
          <button className="iconbtn" aria-label="More" onClick={openExerciseMenu}>
            <Icon name="more" />
          </button>
        </header>

        <div {...sx(null, x.context)}>
          <div {...sx(null, x.tags)}>
            {mode === 'cardio' && <span className="tag acc">Cardio</span>}
            {isSideSet(set) && <span className="tag acc">Per side</span>}
            {mode === 'reps' && (
              <TempoTag
                tempo={tempoOf(entry.target, set)}
                onClick={() =>
                  tempoGuideSheet({
                    tempo: tempoOf(entry.target, set),
                    reps: guideReps(set, entry.target),
                    name: exerciseNameText(ex),
                  })
                }
              />
            )}
            {(ex.tg || ex.bp) && <span className="tag">{ex.tg || ex.bp}</span>}
            {ex.eq && <span className="tag">{ex.eq}</span>}
          </div>
          {entry.target?.note && <div {...sx(null, x.aside, x.note)}>{entry.target.note}</div>}
          {pinnedNote && (
            <div {...sx(null, x.aside, x.note, x.notePinned)}>
              <Icon name="flag" {...sx(null, x.noteIcon)} />
              {`From ${fmtDate(pinnedNote.d, true)}:`} {pinnedNote.note}
            </div>
          )}
          {entry.note && <div {...sx(null, x.aside, x.note)}>{entry.note}</div>}
          {last && <div {...sx(null, x.aside)}>Last time · {fmtDate(last.d)}</div>}
          {guidance && (
            <button {...sx(null, x.aside, x.guidance)} onClick={onProgressionSettings}>
              <Icon name="lightbulb" {...sx(null, x.guidanceIcon)} />
              {guidance.policyLabel}
            </button>
          )}
        </div>
        <Prescription entry={entry} setIdx={setIdx} unit={S.unit} fallbackRest={S.restSec}>
          <PlanBadge entry={entry} mode={mode} />
          <PlateBadge S={S} entry={entry} set={set} />
          {entry.noProg === true && (
            <span {...sx('focus-badge warning', x.badge, x.badgeWarning)}>
              <Icon name="pause" {...sx(null, x.badgeIcon)} />
              Not counted for progression
              {onNoProg && (
                <button type="button" {...sx(null, x.badgeAction)} onClick={() => onNoProg(false)}>
                  Undo
                </button>
              )}
            </span>
          )}
        </Prescription>
        {locked && (
          <p {...sx(null, x.lockNote)} role="status">
            {`Complete set ${firstOpenSet + 1} to edit this one.`}
          </p>
        )}

        <div
          data-testid="focus-set"
          data-tour="set"
          className={'focus-set' + (set.done ? ' complete' : '') + (locked ? ' locked' : '')}
        >
          {isSideSet(set) ? (
            <div {...sx(null, x.sides)}>
              {sideFields('L')}
              {sideFields('R')}
            </div>
          ) : (
            <>
              {mode === 'cardio' ? (
                <>
                  <Stepper
                    {...stp}
                    label="Duration (min)"
                    ariaLabel="duration"
                    value={set.min || 0}
                    step={1}
                    decimal={false}
                    disabled={readOnly}
                    onChange={(value) => onField(setIdx, 'min', value)}
                  />
                  {/* Stored in km/h, shown and typed in the profile's speed unit, as on every other
                cardio input (lib/speed.js). */}
                  <Stepper
                    {...stp}
                    label={speedUnit === 'mph' ? 'Speed (mph)' : 'Speed (km/h)'}
                    ariaLabel="speed"
                    value={toSpeed(set.speed || 0, speedUnit)}
                    step={0.5}
                    disabled={readOnly}
                    onChange={(value) => onField(setIdx, 'speed', fromSpeed(value, speedUnit))}
                  />
                  {/* The treadmill's grade, where the exercise has one (lib/incline.js). */}
                  {cardioCol(ex, entry.sets) === 'incline' && (
                    <Stepper
                      {...stp}
                      label="Incline (%)"
                      ariaLabel="incline"
                      value={set.incline || 0}
                      step={INCLINE_STEP}
                      max={INCLINE_MAX}
                      disabled={readOnly}
                      onChange={(value) => onField(setIdx, 'incline', clampIncline(value))}
                    />
                  )}
                  {/* A bike's, a rower's or a cross trainer's resistance level instead. */}
                  {cardioCol(ex, entry.sets) === 'level' && (
                    <Stepper
                      {...stp}
                      label="Level"
                      ariaLabel="level"
                      value={set.level || 0}
                      step={1}
                      decimal={false}
                      max={LEVEL_MAX}
                      disabled={readOnly}
                      onChange={(value) => onField(setIdx, 'level', clampLevel(value))}
                    />
                  )}
                </>
              ) : (
                <>
                  <Stepper
                    {...stp}
                    label={`Load (${S.unit})`}
                    ariaLabel="load"
                    value={set.w || 0}
                    step={loadStep}
                    onStep={stepLoad}
                    disabled={readOnly}
                    onChange={(value) => onField(setIdx, 'w', value)}
                  />
                  {mode === 'time' ? (
                    <div {...sx(null, x.timed)}>
                      <strong {...sx(null, readOnly && x.numDim)}>
                        {`${set.sec || entry.target?.sec || 45}s hold`}
                      </strong>
                      <Button
                        {...sx(null, x.timedBtn)}
                        icon="play"
                        aria-label="Start set"
                        disabled={readOnly || busy}
                        onClick={() => onStartTimed(setIdx, onProgress)}
                      >
                        Start
                      </Button>
                    </div>
                  ) : mode === 'distance' ? (
                    <Stepper
                      {...stp}
                      label="Metres"
                      ariaLabel="metres"
                      value={set.m || 0}
                      step={5}
                      decimal={false}
                      disabled={readOnly}
                      onChange={(value) => onField(setIdx, 'm', value)}
                    />
                  ) : (
                    <Stepper
                      {...stp}
                      label="Reps"
                      ariaLabel="reps"
                      value={set.r || 0}
                      step={1}
                      decimal={false}
                      disabled={readOnly}
                      onChange={(value) => onField(setIdx, 'r', value)}
                    />
                  )}
                </>
              )}
            </>
          )}
          <div {...sx(null, x.extras)}>
            {drops.map((drop, index) => (
              <div {...sx('focus-extra', x.extra)} key={`drop-${index}`}>
                <span {...sx(null, x.extraName)}>{`Drop ${index + 1}`}</span>
                <Stepper
                  {...stpExtra}
                  label="Load"
                  ariaLabel="load"
                  value={drop.w || 0}
                  step={loadStep}
                  onStep={stepLoad}
                  disabled={readOnly}
                  onChange={(value) => onMutateSet(setIdx, (row) => setDropAt(row, index, { w: value }))}
                />
                <Stepper
                  {...stpExtra}
                  label="Reps"
                  ariaLabel="reps"
                  value={drop.r || 0}
                  step={1}
                  decimal={false}
                  disabled={readOnly}
                  onChange={(value) => onMutateSet(setIdx, (row) => setDropAt(row, index, { r: value }))}
                />
              </div>
            ))}
            {bursts.map((burst, index) => (
              <div {...sx('focus-extra', x.extra)} key={`burst-${index}`}>
                <span {...sx(null, x.extraName)}>
                  {isClusterSet(set) ? `Mini-set ${index + 1}` : `Burst ${index + 1}`}
                </span>
                <Stepper
                  {...stpExtra}
                  label="Reps"
                  ariaLabel="reps"
                  value={burst.r || 0}
                  step={1}
                  decimal={false}
                  disabled={readOnly}
                  onChange={(value) =>
                    onMutateSet(setIdx, (row) => {
                      const delta = (Number(value) || 0) - (clustersOf(row)[index]?.r ?? row.clusters?.[index]?.r ?? 0)
                      return { ...setClusterAt(row, index, { r: value }), r: Math.max(0, (row.r || 0) + delta) }
                    })
                  }
                />
                <span className="dim small">{burst.restSec}s</span>
              </div>
            ))}
          </div>
          {/* The bands this set is done with, as on the list (TestFlight 11-08: missing here). */}
          {mode === 'reps' && usesBands(S, entry.id, entry.target) && (
            <BandChips
              {...sx('focus-bands', x.bands)}
              value={setBandsOf(set)}
              label={`Bands for set ${setIdx + 1}`}
              onToggle={(id) => {
                if (!locked) onMutateSet(setIdx, (row) => toggleSetBand(row, id))
              }}
            />
          )}
          {mode === 'reps' && effortField && (
            <button
              {...sx(['effcell', effortValue == null && 'is-empty'], x.effort)}
              style={
                effortTint
                  ? {
                      color: effortTint,
                      borderColor: effortTint,
                      background: `color-mix(in srgb, ${effortTint} 20%, var(--surface-2))`,
                    }
                  : undefined
              }
              aria-label={EFFORT[effort].hd}
              disabled={readOnly}
              onClick={openEffort}
            >
              {effortValue == null ? EFFORT[effort].hd : fmtNum(effortValue)}
            </button>
          )}
          {/* Cardio: how hard it felt, on the card (Q5). Rated after the fact too, so a done set
            still takes it; only a set further down the list waits its turn. */}
          {mode === 'cardio' && isOn(S, 'effort') && !isWarmupRow(set) && (
            <div {...sx('focus-cardio-eff', x.cardioEff)}>
              <CardioEffortChip
                {...sx(null, x.cardioEffChip)}
                value={set.rpe ?? null}
                disabled={locked}
                onOpen={() =>
                  effortPickerSheet('rpe', set.rpe ?? null, (value) => onField(setIdx, 'rpe', value), { cardio: true })
                }
              />
            </div>
          )}
        </div>
        <Button
          {...sx(null, x.complete)}
          variant="primary"
          icon="check"
          data-tour="tick"
          aria-label="Complete set"
          onClick={complete}
        >
          {set.done ? 'Completed' : 'Complete'}
        </Button>
        <div {...sx(null, x.secondary)}>
          <button
            {...sx(null, x.skip)}
            aria-label="Skip set"
            disabled={setIdx >= entry.sets.length - 1}
            onClick={() => selectSet(setIdx + 1)}
          >
            <Icon name="play" />
            Skip
          </button>
          <button {...sx('iconbtn', x.secondaryMenu)} aria-label="Set menu" onClick={openSetMenu}>
            <Icon name="more" />
          </button>
        </div>
      </div>

      <footer {...sx(null, x.pager)}>
        <button
          {...sx(null, x.pagerBtn)}
          aria-label="Previous set"
          disabled={setIdx === 0}
          onClick={() => selectSet(setIdx - 1)}
        >
          <Icon name="chevronLeft" />
        </button>
        <div {...sx('focus-dots', x.dots)}>
          {entry.sets.map((row, index) => (
            <button
              key={index}
              aria-label={`Set ${index + 1}`}
              {...sx(
                [index === setIdx && 'active', row.done && 'done'],
                x.dot,
                index === setIdx && x.dotActive,
                row.done && x.dotDone,
              )}
              onClick={() => selectSet(index)}
            />
          ))}
        </div>
        <button
          {...sx(null, x.pagerBtn)}
          aria-label="Next set"
          disabled={setIdx === entry.sets.length - 1}
          onClick={() => selectSet(setIdx + 1)}
        >
          <Icon name="chevronRight" />
        </button>
      </footer>
    </div>
  )
}
