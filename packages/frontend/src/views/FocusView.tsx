import { TempoTag, tempoGuideSheet } from '../components/Tempo.tsx'
import { tempoOf, guideReps } from '../lib/tempo.ts'
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exOr } from '../lib/exercises.ts'
import { clampIncline, INCLINE_MAX, INCLINE_STEP, clampLevel, LEVEL_MAX, cardioCol } from '../lib/incline.ts'
import { exerciseNameClass, exerciseNameFor } from '../lib/exercise-name.ts'
import { fmtDate, exerciseNameText } from '../lib/format.ts'
import { effortOf } from '../lib/history.ts'
import { lastEntryFor, pinnedNoteFor } from '../lib/history.ts'
import { progressionGuidance } from '../lib/progression-copy.ts'
import {
  isClusterSet,
  isFailureSet,
  isSideSet,
  isWarmupRow,
  setDropAt,
  setSideClusterAt,
  setSideDropAt,
  setSideField,
} from '../lib/workout-model.ts'
import { weightIncrement } from '../lib/progression.ts'
import { speedUnitOf, toSpeed, fromSpeed } from '../lib/speed.ts'
import {
  effortPickerSheet,
  exerciseDetailSheet,
  exerciseHistorySheet,
  exerciseNoteSheet,
  menuSheet,
  barWeightSheet,
} from '../sheets.tsx'
import Icon from '../components/Icon.tsx'
import { BandChips } from '../components/Bands.tsx'
import { usesBands, setBandsOf, toggleSetBand } from '../lib/bands.ts'
import Glyph from '../components/Glyph.tsx'
import { Button, Stepper } from '../components/ui.tsx'
import { sx } from '../lib/sx.ts'
import { styles as x } from './FocusView.styles.ts'
import { openExternal } from '../components/CustomMedia.tsx'
import { isOn } from '../lib/modules.ts'
import CardioEffortChip from '../components/CardioEffortChip.tsx'
import type { ReactNode } from 'react'
import type { AppState, ExerciseMode, SetRow } from '../lib/domain-types.ts'
import type { LiveEntry, Side } from './workout-block-types.ts'
// What Focus shows, says and does is in views/focus/, shared with FocusView.solid.tsx.
import { focusActions, type FocusSnapshot } from './focus/focus-actions.ts'
import { exerciseMenu, setMenu } from './focus/focus-menus.ts'
import { firstIncomplete, noPointers, shownSetIndex } from './focus/focus-pointers.ts'
import type { FocusViewProps } from './focus/focus-props.ts'
import {
  autoSetAt,
  burstRows,
  dropRows,
  focusEntry,
  focusMode,
  focusProfile,
  loadStepper,
  sequenceIndex,
  setBurstReps,
  slotOf,
  supersetSequence,
} from './focus/focus-sets.ts'
import { effortCell, planBadge, plateBadge, prescriptionBadges, supersetNames } from './focus/focus-text.ts'

interface PrescriptionProps {
  entry: LiveEntry
  setIdx: number
  unit: string
  fallbackRest: number | undefined
  children?: ReactNode
}

function Prescription({ entry, setIdx, unit, fallbackRest, children }: PrescriptionProps) {
  return (
    <div {...sx('focus-prescription', x.prescription)}>
      <span {...sx('focus-badge', x.badge, x.progress)}>
        {setIdx + 1}/{entry.sets.length}
      </span>
      {prescriptionBadges(entry, unit, fallbackRest).map((label) => (
        <span {...sx('focus-badge', x.badge)} key={label}>
          {label}
        </span>
      ))}
      {children}
    </div>
  )
}

function PlanBadge({ entry, mode }: { entry: LiveEntry; mode: ExerciseMode }) {
  const text = planBadge(entry, mode)
  return text ? <span {...sx('focus-badge plan', x.badge, x.badgePlan)}>{text}</span> : null
}

function PlateBadge({ S, entry, set }: { S: AppState; entry: LiveEntry; set: SetRow }) {
  const plates = plateBadge(S, entry, set)
  if (!plates) return null
  return (
    <span {...sx('focus-badge plate', x.badge)}>
      <Icon name="plate" {...sx(null, x.badgeIcon)} />
      {plates.text}
      {plates.short && (
        <>
          {' '}
          · <span {...sx(null, x.short)}>{plates.short}</span>
        </>
      )}
    </span>
  )
}

export default function FocusView(props: FocusViewProps) {
  const { entryIdx, unit, onField, onMutateSet, onProgressionSettings, onNoProg, busy, onUnpair, pointerEpoch } = props
  const live = useStore((state) => state.S)
  const S: AppState = focusProfile(live, entryIdx)
  const speedUnit = speedUnitOf(S)
  const entries = S.active?.entries ?? []
  const shown = entries[entryIdx]
  // The parent only shows Focus on an exercise of the running session; the stand-in keeps the
  // hooks below in order for the render that returns nothing (after them) when it is gone.
  const entry: LiveEntry = focusEntry(shown)
  const ex = exOr(entry.id)
  const last = lastEntryFor(S, entry.id)
  const pinnedNote = pinnedNoteFor(S, entry.id)
  const guidance = progressionGuidance(entry.plan)
  const [pointerState, setPointerState] = useState(() => noPointers(pointerEpoch))
  const setIdx = shownSetIndex(pointerState, pointerEpoch, entryIdx, entry)
  const shownSet = entry.sets[setIdx]
  const set: SetRow = shownSet ?? {}
  const firstOpenSet = firstIncomplete(entry)
  const locked = !set.done && setIdx > firstOpenSet
  const readOnly = set.done || locked
  // A done or locked set greys its numbers (FocusView.styles numDim); steppers right in the set
  // or a side sit 12px below what's above them, the ones in a drop or burst row take small labels.
  const numClassName = readOnly ? sx(null, x.numDim).className : ''
  const stp = { wrapClassName: sx(null, x.stepper).className, numClassName }
  const stpExtra = { labelClassName: sx(null, x.extraLabel).className, numClassName }
  const mode = focusMode(entry)
  const effort = effortOf(S)
  const effortShown = effortCell(effort, set)
  const loadStep = weightIncrement(slotOf(entry), S.unit)
  const stepLoad = loadStepper(S, entry, mode)
  // What is on screen now; every tap works on it (focus-actions.ts).
  const at: FocusSnapshot = { ...props, S, entries, entry, mode, setIdx, set, changePointers: setPointerState }
  const act = focusActions(at)
  // Holds that run themselves (lib/auto-holds.js): the set on screen follows the one the chain is
  // counting in or holding, which no tap here moved to.
  const autoAt = useUI((s) => autoSetAt(s, entryIdx))
  useEffect(() => {
    if (autoAt != null && autoAt !== setIdx) act.selectSet(autoAt)
  }, [autoAt])
  if (!shown || !shownSet) return null
  const sequence = supersetSequence(entries, unit)
  const sequenceIdx = sequenceIndex(sequence, entryIdx, setIdx)

  const sideFields = (side: Side) => {
    // Only called for a per-side row (the render below checks).
    if (!isSideSet(set)) return null
    const sideSet = set.sides[side]
    const change = (field: string, value: number) => onMutateSet(setIdx, (row) => setSideField(row, side, field, value))
    return (
      <section {...sx(null, x.side)} data-focus-side={side}>
        <div {...sx(null, x.sideHeader)}>
          <strong>{side === 'L' ? 'Left' : 'Right'}</strong>
          <button
            aria-label={side === 'L' ? 'Complete left side' : 'Complete right side'}
            {...sx(null, x.sideCheck, sideSet.done && x.sideCheckDone)}
            onClick={() => act.completeSide(side)}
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
          {dropRows(sideSet).map((drop, index) => (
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
          {burstRows(sideSet).map((burst, index) => (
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

  const openExerciseMenu = () =>
    menuSheet(exerciseMenu(at, { exerciseNoteSheet, exerciseHistorySheet, barWeightSheet, openExternal }))
  const openSetMenu = () => menuSheet(setMenu(at, effortPickerSheet))

  return (
    <div {...sx(null, x.view)} data-testid="focus-view">
      <div {...sx('focus-card', x.card)}>
        {unit.length > 1 && (
          <div {...sx('focus-superset-inline', x.supersetInline)}>
            <Icon name="reset" {...sx(null, x.supersetIcon)} />
            <strong {...sx(null, x.supersetName)}>Superset: {supersetNames(entries, unit)}</strong>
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
                onClick={() => act.selectSequence(sequenceIdx - 1)}
              >
                <Icon name="chevronLeft" />
              </button>
              <button
                {...sx(null, x.supersetNavBtn)}
                aria-label="Next superset set"
                disabled={sequenceIdx < 0 || sequenceIdx >= sequence.length - 1}
                onClick={() => act.selectSequence(sequenceIdx + 1)}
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
            <button {...sx(null, x.aside, x.guidance)} onClick={onProgressionSettings ?? undefined}>
              <Icon name="lightbulb" {...sx(null, x.guidanceIcon)} />
              {guidance.policyLabel}
            </button>
          )}
        </div>
        <Prescription entry={entry} setIdx={setIdx} unit={String(S.unit)} fallbackRest={S.restSec}>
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
                        onClick={act.startHold}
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
            {dropRows(set).map((drop, index) => (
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
            {burstRows(set).map((burst, index) => (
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
                  onChange={(value) => onMutateSet(setIdx, (row) => setBurstReps(row, index, value))}
                />
                <span className="dim small">{burst.restSec}s</span>
              </div>
            ))}
          </div>
          {/* The bands this set is done with, as on the list (beta 11-08: missing here). */}
          {mode === 'reps' && usesBands(S, entry.id, entry.target) && (
            <BandChips
              {...sx('focus-bands', x.bands)}
              value={setBandsOf(set)}
              label={`Bands for set ${setIdx + 1}`}
              onToggle={(id) => {
                if (!locked) onMutateSet(setIdx, (row) => toggleSetBand(row, id) ?? row)
              }}
            />
          )}
          {mode === 'reps' && effortShown && (
            <button
              {...sx(['effcell', effortShown.value == null && 'is-empty'], x.effort)}
              style={
                effortShown.tint
                  ? {
                      color: effortShown.tint,
                      borderColor: effortShown.tint,
                      background: `color-mix(in srgb, ${effortShown.tint} 20%, var(--surface-2))`,
                    }
                  : undefined
              }
              aria-label={effortShown.label}
              disabled={readOnly}
              onClick={() => act.rateEffort(effort, effortPickerSheet)}
            >
              {effortShown.text}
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
                onOpen={() => act.rateCardio(effortPickerSheet)}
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
          onClick={act.complete}
        >
          {set.done ? 'Completed' : 'Complete'}
        </Button>
        <div {...sx(null, x.secondary)}>
          <button
            {...sx(null, x.skip)}
            aria-label="Skip set"
            disabled={setIdx >= entry.sets.length - 1}
            onClick={() => act.selectSet(setIdx + 1)}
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
          onClick={() => act.selectSet(setIdx - 1)}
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
              onClick={() => act.selectSet(index)}
            />
          ))}
        </div>
        <button
          {...sx(null, x.pagerBtn)}
          aria-label="Next set"
          disabled={setIdx === entry.sets.length - 1}
          onClick={() => act.selectSet(setIdx + 1)}
        >
          <Icon name="chevronRight" />
        </button>
      </footer>
    </div>
  )
}
