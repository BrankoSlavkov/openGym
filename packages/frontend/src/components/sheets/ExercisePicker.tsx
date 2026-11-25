import { componentStyles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useDeferredValue, useRef, useState } from 'react'
import { useStore, type ProfileState } from '../../store/useStore.ts'
import {
  EXIDX,
  BODYPARTS,
  allExercises,
  equipmentOf,
  byCategory,
  searchExercises,
  similarExercises,
} from '../../lib/exercises.ts'
import { activeProfile, exAvailable } from '../../lib/equipment.ts'
import { NotHereButton } from '../MachinePicker.tsx'
import { fmtNum, exerciseNameText, exCount } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { Thumb } from '../Media.tsx'
import Icon from '../Icon.tsx'
import { Button, SelectRow } from '../ui.tsx'
import MuscleExplorer from '../MuscleExplorer.tsx'
import GymHiddenLine from '../GymHiddenLine.tsx'
import ExerciseViewToggle from '../ExerciseViewToggle.tsx'
import { sameMuscleFirst, swapMuscleOf } from '../../lib/similar-exercises.ts'
import { suggestedSubstitutes, relatedSubstitutes } from '../../lib/exercise-substitutes.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { useSheetKeyboard, useRevealActiveChip, tappable } from '../../lib/use-sheet-keyboard.ts'
import { useAutoMore } from '../../lib/use-auto-more.ts'
import { isFav, sortFavouritesFirst, sortYoursFirst } from '../../lib/favourites.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import { customExSheet } from './CustomExSheet.tsx'
import { type Ex, ui } from './shared/store.ts'

/* ============================ exercise picker ============================ */
// Exercises already used in your routines or past workouts (for the "Chosen" filter + a marker).
function usageMap(st: ProfileState): Record<string, number> {
  const u: Record<string, number> = {}
  st.routines.forEach((r) =>
    r.ex.forEach((e) => {
      u[e.id] = (u[e.id] || 0) + 1
    }),
  )
  st.workouts.forEach((w) =>
    (w.entries || []).forEach((e) => {
      if (e.id != null) u[e.id] = (u[e.id] || 0) + 1
    }),
  )
  return u
}
// The swap pickers' own scope (#473): exercises sharing the swapped exercise's target muscle.
const SAME = '≈'
/** Gets the picked exercise; `quick` is the row's own + (commit with the defaults). */
export type PickExercise = (ex: Exercise, quick?: boolean) => void
export interface ExercisePickerOptions {
  /** What the pick is for when it is not an add ("Replace exercise"). */
  title?: string
  /** The exercise a swap or replace is away from. */
  like?: string | null
  actionIcon?: string
  /** The slot's planned substitutes, listed first. */
  backups?: readonly string[] | null
  askCoach?: (() => void) | null
}
interface ExercisePickerProps extends ExercisePickerOptions {
  onPick: PickExercise
  close: () => void
}
/** The catalogue's exercise type, which only catalogue rows carry. */
const catOf = (e: Ex | null | undefined) => (e && 'cat' in e ? e.cat : undefined)
function ExercisePicker({ onPick, title, close, like, actionIcon, backups, askCoach }: ExercisePickerProps) {
  const st = useStore((s) => s.S)
  const isSwap =
    !!like ||
    title === 'Swap exercise' ||
    title === 'Replace exercise' ||
    title === 'Swap exercise' ||
    title === 'Replace exercise'
  const quickIcon = actionIcon || (isSwap ? 'swap' : 'plus')
  const quickLabel = (e: Exercise) =>
    isSwap
      ? title
        ? `${title}: ${exerciseNameText(e)}`
        : `${'Swap exercise'}: ${exerciseNameText(e)}`
      : `Add “${exerciseNameText(e)}”`
  const usage = usageMap(st)
  const [q, setQ] = useState('')
  const backupList = (Array.isArray(backups) ? backups : []).map((id) => EXIDX[id]).filter((e): e is Exercise => !!e)
  // What a swap is away from: the picker opens on what trains the same muscle, if anything you
  // can use does, and "All" is one tap back to everything. Suggested substitutes (#674) lead
  // whichever list that is.
  const likeEx = like ? EXIDX[like] || allExercises(st).find((e) => e.id === like) || null : null
  // A muscle nothing else trains gets no chip at all rather than one that lists nothing.
  const likeTg = swapMuscleOf(likeEx) && sameMuscleFirst(allExercises(st), likeEx).length ? swapMuscleOf(likeEx) : ''
  const [bp, setBp] = useState(() => {
    if (!likeTg) return ''
    const prof = activeProfile(st)
    return sameMuscleFirst(allExercises(st), likeEx).some((e) => !prof || exAvailable(st, e)) ? SAME : ''
  }) // '' = all, '★' = chosen, '☆' = favourites, '≈' = same muscle, else a body part
  const [eq, setEq] = useState('') // '' = any equipment
  const [cat, setCat] = useState('') // '' = any type
  const [showAll, setShowAll] = useState(false)
  // The gym a swap's list is filtered for (#674): null follows the active gym from Settings, ''
  // is all equipment, else a profile's id. Picking one here only filters this list. Switching
  // the gym for real stays in Settings, so a swap at a friend's gym never changes what your
  // own sessions, Home and the gym reminder think you have.
  const [gym, setGym] = useState<string | null>(null)
  const [shown, setShown] = useState(50)
  const [byMuscle, setByMuscle] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const bpStrip = useRef<HTMLDivElement>(null),
    eqStrip = useRef<HTMLDivElement>(null),
    catStrip = useRef<HTMLDivElement>(null)
  const onSearchFocus = useSheetKeyboard(searchRef)
  const moreRef = useAutoMore(() => setShown((s) => s + 50))
  const all = allExercises(st).filter((e) => e.id !== like)
  const gymS = gym == null ? st : { ...st, equipFilterOn: !!gym, activeEquipId: gym || st.activeEquipId }
  const profile = activeProfile(gymS)
  const profiles = st.equipProfiles || []
  const inScope = (e: Exercise) => (bp === '★' ? usage[e.id] : bp === '☆' ? isFav(st, e.id) : !bp || e.bp === bp)
  let inPart = searchExercises(bp === SAME ? sameMuscleFirst(all, likeEx) : all.filter(inScope), q)
  if (bp === '★')
    inPart = [...inPart].sort(
      (a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0) || exerciseNameFor(a).localeCompare(exerciseNameFor(b)),
    )
  // The Library's Type row (issue #521), with its fallback: a type the search or muscle group
  // narrowed away is ignored for this view, not forgotten.
  const { opts: catOpts, on: catOn, list: base } = byCategory(inPart, cat)
  const eqFiltered = profile && !showAll ? base.filter((e) => exAvailable(gymS, e)) : base
  // What a search found that the gym leaves out, counted under the results.
  const gymHidden = q.trim() ? base.length - eqFiltered.length : 0
  const eqOpts = equipmentOf(eqFiltered)
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = eqOpts.includes(eq) ? eq : ''
  // Favourites float to the top of whatever the filters left (issue #6), the rest keeps its order.
  // On the same-muscle list the equipment order wins: what is on the same kit comes first,
  // favourites leading within each half.
  // While searching, what you have logged or planned follows right after them.
  const narrowedList = eqOn ? eqFiltered.filter((e) => e.eq === eqOn) : eqFiltered
  const ranked = q.trim() ? sortYoursFirst(narrowedList, st, usage) : sortFavouritesFirst(narrowedList, st)
  const f = bp === SAME ? sameMuscleFirst(ranked, likeEx) : ranked
  const showSuggestions = !!like && !q.trim() && bp !== '★' && bp !== '☆'
  // A planned backup is already listed first, so it is not suggested a second time.
  const pool = backupList.length && !q.trim() ? f.filter((e) => !backupList.includes(e)) : f
  const closeMatches = showSuggestions ? suggestedSubstitutes(pool, likeEx) : []
  const suggested = closeMatches.length ? closeMatches : showSuggestions ? relatedSubstitutes(pool, likeEx) : []
  const remaining = f.filter((e) => !suggested.includes(e))
  const chosenCount = Object.keys(usage).length
  const favCount = (st.favEx || []).length
  const special = bp === '★' || bp === '☆'
  // The Library's live result count (GitLab !31), for the same reason: how many are left.
  const narrowed = !!(q.trim() || bp || eqOn || catOn)
  useRevealActiveChip(bpStrip, bp)
  useRevealActiveChip(eqStrip, eqOn)
  useRevealActiveChip(catStrip, catOn)
  // Close but not exact (a typo too many, most of the words, a similar name), listed under the
  // results once you have scrolled to their end, so a search almost never ends on nothing.
  // Worked out a beat behind the typing (useDeferredValue): the list itself never waits for it.
  const qLate = useDeferredValue(q)
  const similar =
    q.trim() && qLate === q && !special && f.length <= shown
      ? similarExercises(
          (profile && !showAll ? all.filter((e) => exAvailable(gymS, e)) : all).filter(
            (e) => bp === SAME || !bp || e.bp === bp,
          ),
          q,
          f,
          f.length ? 12 : 30,
        )
      : []
  // The name opens the config sheet, stretched over the row; the quick add is its sibling (card dismiss pass).
  const pickRow = (e: Exercise) => (
    <div key={e.id} className="item tap-host">
      <Thumb ex={e} />
      <button type="button" className="grow item-open tap-main" onClick={() => onPick(e)}>
        <span className={`tt ${exerciseNameClass(e)}`}>
          {isFav(st, e.id) && <Icon name="starFill" className="fav-star" />}
          {exerciseNameFor(e)}
        </span>
        <span className="ss capitalize">
          {(e.tg && MUSCLE_NAME[e.tg]) || e.tg || e.bp} · {e.eq}
        </span>
      </button>
      {/* Accent tag = already in a routine/log ("Chosen"); the yellow star by the name = favourite. */}
      {usage[e.id] && (
        <span className="tag acc">
          <Icon name="starFill" />
        </span>
      )}
      {/* "Not at my gym" (#923): takes this machine out of the gym the list is filtered for. */}
      {profile && !showAll && <NotHereButton profile={profile} ex={e} />}
      {/* A "+" or "swap" glyph reads as "commit this now" — it used to just open the same detail sheet as
            tapping the row, so it added nothing until you'd scrolled past the sets/reps config
            and found the real button. Now it does what it looks like: commits with the default
            config right away. In a swap or replace flow (#561), the opposed-arrows glyph makes it clear
            this replaces the chosen exercise rather than adding a new one. Tapping the row itself still
            opens the detail/config sheet, for when you want to set sets/reps before committing. */}
      <button
        type="button"
        className="iconbtn chev"
        aria-label={quickLabel(e)}
        style={{ padding: 8, margin: -8 }}
        onClick={() => onPick(e, true)}
      >
        <Icon name={quickIcon} />
      </button>
    </div>
  )
  if (byMuscle)
    return (
      <>
        <div className="row between" style={{ marginBottom: 10 }}>
          <h3>{title || 'Add exercise'}</h3>
          <Button size="sm" variant="ghost" onClick={() => setByMuscle(false)}>
            All
          </Button>
        </div>
        <MuscleExplorer onPick={onPick} pickIcon={quickIcon} />
      </>
    )

  return (
    <>
      <div className="row between" style={{ marginBottom: 10 }}>
        <h3>{title || 'Add exercise'}</h3>
        <Button size="sm" variant="tinted" icon="figureStrength" onClick={() => setByMuscle(true)}>
          By muscle
        </Button>
      </div>
      {likeEx && (
        <p className="small dim" style={{ margin: '0 0 12px' }}>
          {`Replacing ${exerciseNameFor(likeEx)}`}
        </p>
      )}
      {like && profiles.length > 0 && (
        <div className="sect-b" style={{ marginBottom: 12 }}>
          <SelectRow
            icon="house"
            title="Gym"
            value={profile && profiles.some((p) => p.id === profile.id) ? profile.id : ''}
            options={[{ value: '', label: 'All equipment' }, ...profiles.map((p) => ({ value: p.id, label: p.name }))]}
            onChange={(id) => {
              setGym(id)
              setShowAll(false)
              setEq('')
              setCat('')
              setShown(50)
            }}
          />
          <p className="small dim" style={{ margin: '6px 4px 0' }}>
            Just for this list. Your gym in Settings stays put.
          </p>
        </div>
      )}
      {/* .picker-search is what index.css keys the keyboard-aware sheet layout on: the sheet
        lifts above the keys and the search stays put while the list scrolls under it. */}
      <div className="picker-search">
        <div className="search-row">
          <div className={'search' + (narrowed ? ' has-count' : '') + (q ? ' has-clear' : '')}>
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={searchRef}
              className="input"
              placeholder={`Search ${all.length} exercises…`}
              value={q}
              onFocus={onSearchFocus}
              onChange={(e) => {
                setQ(e.target.value)
                setShown(50)
              }}
            />
            {narrowed && (
              <span className="search-count" role="status" aria-label={exCount(f.length)}>
                {fmtNum(f.length)}
              </span>
            )}
            {q && (
              <button
                className="clear"
                onClick={() => {
                  setQ('')
                  setShown(50)
                }}
                aria-label="Clear"
              >
                <Icon name="xmark" />
              </button>
            )}
          </div>
          <ExerciseViewToggle />
        </div>
      </div>
      {profile && !(like && profiles.length) && (
        <div className="small dim row" style={{ margin: '8px 0 2px', gap: 6, alignItems: 'center' }}>
          <Icon name="kettlebell" style={{ fontSize: 'var(--fs-footnote)' }} />
          {showAll ? 'Showing all equipment' : `Showing what you have in "${profile.name}"`}
          <button
            className="chip nocap"
            style={{ marginInlineStart: 'auto', padding: '3px 10px', fontSize: 'var(--fs-caption)' }}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? `Filter by "${profile.name}"` : 'Show all equipment'}
          </button>
        </div>
      )}
      {/* Changing muscle group keeps the equipment filter: if it still has exercises under the new
        group the filter stays applied, and if not the eqOn fallback above drops it for this view
        without forgetting the choice (issue #71). The favourites/chosen chips still clear it —
        those are cross-body-part views where a stale equipment filter would be confusing. */}
      <div
        className="chips"
        ref={bpStrip}
        style={{ margin: eqOpts.length > 1 || catOpts.length > 1 ? '10px 0 6px' : '10px 0' }}
      >
        {likeTg && (
          <button
            className={'chip nocap' + (bp === SAME ? ' on' : '')}
            onClick={() => {
              setBp(SAME)
              setShown(50)
            }}
          >
            <Icon
              name="figureStrength"
              style={{
                fontSize: 'var(--fs-caption)',
                display: 'inline-block',
                marginInlineEnd: 4,
                verticalAlign: '-1px',
              }}
            />
            {`Same muscle: ${MUSCLE_NAME[likeTg] || likeTg}`}
          </button>
        )}
        {favCount > 0 && (
          <button
            className={'chip' + (bp === '☆' ? ' on' : '')}
            onClick={() => {
              setBp('☆')
              setEq('')
              setShown(50)
            }}
          >
            <Icon name="starFill" className="fav-star" />
            Favourites ({favCount})
          </button>
        )}
        {chosenCount > 0 && (
          <button
            className={'chip' + (bp === '★' ? ' on' : '')}
            onClick={() => {
              setBp('★')
              setEq('')
              setShown(50)
            }}
          >
            <Icon
              name="starFill"
              style={{
                fontSize: 'var(--fs-caption)',
                display: 'inline-block',
                marginInlineEnd: 4,
                verticalAlign: '-1px',
              }}
            />
            Chosen ({chosenCount})
          </button>
        )}
        <button
          className={'chip nocap' + (!bp ? ' on' : '')}
          onClick={() => {
            setBp('')
            setShown(50)
          }}
        >
          All
        </button>
        {BODYPARTS.map((b) => (
          <button
            key={b}
            className={'chip' + (bp === b ? ' on' : '')}
            onClick={() => {
              setBp(b)
              setShown(50)
            }}
          >
            {b}
          </button>
        ))}
      </div>
      {catOpts.length > 1 && (
        <div className="chips" ref={catStrip} style={{ marginBottom: eqOpts.length > 1 ? 6 : 10 }}>
          <button
            className={'chip nocap' + (!catOn ? ' on' : '')}
            onClick={() => {
              setCat('')
              setShown(50)
            }}
          >
            Any type
          </button>
          {catOpts.map((x) => (
            <button
              key={x}
              className={'chip' + (catOn === x ? ' on' : '')}
              aria-label={nameIn('Exercise type', x)}
              onClick={() => {
                setCat(x)
                setShown(50)
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {eqOpts.length > 1 && (
        <div className="chips" ref={eqStrip} style={{ marginBottom: 10 }}>
          <button
            className={'chip nocap' + (!eqOn ? ' on' : '')}
            onClick={() => {
              setEq('')
              setShown(50)
            }}
          >
            Any equipment
          </button>
          {eqOpts.map((x) => (
            <button
              key={x}
              className={'chip' + (eqOn === x ? ' on' : '')}
              onClick={() => {
                setEq(x)
                setShown(50)
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
      {/* The Coach's pick, when one is set up (#1003): it knows the workout, the gym and the
        history, and answers in the workout's own sheet (components/WorkoutCoachSheet.tsx). */}
      {askCoach && !q.trim() && (
        <Button
          icon="sparkles"
          className={'picker-coach ' + stylex.props(componentStyles.pickerCoach).className}
          onClick={() => {
            close()
            askCoach()
          }}
        >
          Ask the Coach for a swap
        </Button>
      )}
      {/* The slot's planned substitutes, first, while nothing is typed: the plan already knows. */}
      {backupList.length > 0 && !q.trim() && (
        <>
          <h4 className="sec">Your backups</h4>
          <div className={'list' + (st.exerciseView === 'cards' ? ' ex-grid' : '')}>{backupList.map(pickRow)}</div>
          {!like && <h4 className="sec">Everything else</h4>}
        </>
      )}
      {showSuggestions && (
        <section aria-label="Suggested substitutes">
          <h4 className="sec">Suggested substitutes</h4>
          <p className="small dim" style={{ margin: '0 0 8px' }}>
            {closeMatches.length
              ? 'Same movement and muscle'
              : suggested.length
                ? suggested.some((e) => catOf(e) !== catOf(likeEx))
                  ? 'Same muscle, different exercise type. Check suitability.'
                  : suggested.some((e) => e.tg !== likeEx?.tg)
                    ? 'Related muscles and exercise type. The movement may differ.'
                    : 'Same muscle and exercise type. The movement may differ.'
                : 'No suitable suggestions with these filters. Browse below or change gym.'}
          </p>
          <div className={'list' + (st.exerciseView === 'cards' ? ' ex-grid' : '')}>{suggested.map(pickRow)}</div>
        </section>
      )}
      {like && (
        <h4 className="sec">
          {q.trim()
            ? 'Search results'
            : bp === SAME
              ? `Same muscle: ${MUSCLE_NAME[likeTg] || likeTg}`
              : suggested.length || backupList.length
                ? 'All other exercises'
                : 'All exercises'}
        </h4>
      )}
      <div className={'list' + (st.exerciseView === 'cards' ? ' ex-grid' : '')}>
        {!special && (
          <div className="item ex-new" {...tappable(() => customExSheet(null, (ex) => onPick(ex), q.trim()))}>
            <div className="thumb thumb-x">
              <Icon name="plusCircle" />
            </div>
            <div className="grow">
              <div className="tt">Create your own exercise</div>
              <div className="ss">name + body part, and a photo or video if you like</div>
            </div>
            <Icon name="plus" className="chev" />
          </div>
        )}
        {remaining.slice(0, shown).map(pickRow)}
        {f.length === 0 && !special && (
          <div className="empty">No matches. Try another search or equipment profile.</div>
        )}
        {f.length === 0 && bp === '★' && (
          <div className="empty">Nothing picked yet. Add some exercises and they’ll show up here.</div>
        )}
        {f.length === 0 && bp === '☆' && (
          <div className="empty">No favourites yet. Tap the star on an exercise to add one.</div>
        )}
        {remaining.length <= shown && (
          <GymHiddenLine count={gymHidden} profile={profile} onShowAll={() => setShowAll(true)} />
        )}
        {similar.length > 0 && (
          <h4 className="sec similar-label">{f.length ? 'Similar exercises' : 'No exact match. These come close:'}</h4>
        )}
        {similar.map(pickRow)}
      </div>
      {remaining.length > shown && (
        <>
          <div style={{ height: 8 }} />
          <Button ref={moreRef} onClick={() => setShown((s) => s + 50)}>
            Show more
          </Button>
        </>
      )}
    </>
  )
}
// `title` names what the pick is for when it is not an add — the routine editor's Replace (#110).
// `like` is the exercise a swap or a replace is away from: the picker then opens on the ones that
// train the same muscle, same equipment first (#473), with suggested substitutes on top and a gym
// choice that filters only this list (#674).
// `backups`: the slot's planned substitutes (lib/routine-backups.ts), listed first in a swap.
export const exercisePicker = (
  onPick: PickExercise,
  { title, like, actionIcon, backups, askCoach }: ExercisePickerOptions = {},
) =>
  ui().openSheet((close) => (
    <ExercisePicker
      onPick={onPick}
      title={title}
      like={like}
      actionIcon={actionIcon}
      backups={backups}
      askCoach={askCoach}
      close={close}
    />
  ))
