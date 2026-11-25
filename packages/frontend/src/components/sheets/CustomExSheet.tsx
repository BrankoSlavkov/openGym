import { useRef, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { EXIDX, BODYPARTS, allExercises } from '../../lib/exercises.ts'
import { ALL_EQUIPMENT, kitOf, knownKit } from '../../lib/equipment.ts'
import { uid } from '../../lib/format.ts'
import CustomMediaField, { type CustomMediaChange } from '../CustomMediaField.tsx'
import { mediaOf, normalizeMediaRef, cleanUrl } from '../../lib/media-refs.ts'
import { syncMedia } from '../../lib/media-sync.ts'
import KitChips from '../KitChips.tsx'
import { normalizeAliases } from '../../lib/exercise-aliases.ts'
import { ExerciseAliasesField, ExerciseAliasesLink } from '../ExerciseAliases.tsx'
import Icon from '../Icon.tsx'
import { Button, MultiSelectRow } from '../ui.tsx'
import {
  MUSCLES,
  MUSCLE_NAME,
  muscleGroupsOf,
  hasExplicitMuscleMetadata,
  inMuscleOrder,
  MUSCLE_MODEL,
} from '../../lib/muscles.ts'
import { useSheetKeyboard } from '../../lib/use-sheet-keyboard.ts'
import type { CustomExercise, Exercise } from '../../lib/domain-types.ts'
import { deleteCustomEx } from './CustomExActions.tsx'
import { S, toast, ui, update } from './shared/store.ts'

/* ============================ custom exercises (issue #11) ============================ */
// Name + body part is all it takes — the exercise then behaves like any built-in one
// (planning, logging, PRs, stats). A photo, GIF or video of your own, and a link to a video or
// guide, are optional (components/CustomMediaField.tsx): the state keeps a small reference to the
// file, never the file itself, and the link is cleaned on save and again whenever it is opened.
interface CustomExFormProps {
  existing?: CustomExercise | null
  /** The name to start from (what was searched for). */
  prefill?: string
  onDone?: ((ex: Exercise) => void) | null
  close: () => void
}
function CustomExForm({ existing, prefill, onDone, close }: CustomExFormProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const onNameFocus = useSheetKeyboard(nameRef)
  const [n, setN] = useState(existing ? existing.n : prefill || '')
  const [aliases, setAliases] = useState(() => normalizeAliases(existing?.aliases).join(', '))
  const [aliasesOpen, setAliasesOpen] = useState(false)
  const [bp, setBp] = useState(existing ? existing.bp : '')
  const [eq, setEq] = useState(existing ? existing.eq || '' : '')
  // Your own kit it needs (#323): it then shows only at gyms whose profile has it.
  const [kit, setKit] = useState(() => kitOf(existing))
  const knownKitList = knownKit(useStore.getState().S)
  const storedEq =
    existing && typeof existing.eq === 'string' && existing.eq && !ALL_EQUIPMENT.includes(existing.eq)
      ? existing.eq
      : null
  const [desc, setDesc] = useState(existing ? existing.desc || '' : '')
  const [media, setMedia] = useState(() => mediaOf(existing))
  // Whether this form changed the media at all. An edit that did not touch it writes back what the
  // exercise had, byte for byte: a ref from a newer version of the app (a codec or type this one
  // does not know) reads as nothing here, and re-normalizing it on a rename would delete it on
  // every device.
  const [mediaTouched, setMediaTouched] = useState(false)
  const [url, setUrl] = useState(existing && typeof existing.url === 'string' ? existing.url : '')
  const onMedia = (patch: CustomMediaChange) => {
    if ('media' in patch) {
      setMedia(patch.media)
      setMediaTouched(true)
    }
    if ('url' in patch) setUrl(patch.url)
  }
  // Saved before the 1.4.5 split (#638, no `mv: 2`): "Lats & upper back" was one muscle, so it
  // opens as both. A plain "Shoulders" stays as it is, a chip of its own until it is swapped for a head.
  const legacyEx = !!existing && existing.mv !== MUSCLE_MODEL
  const fromLegacy = (list: string[]) =>
    legacyEx ? [...new Set(list.flatMap((m) => (m === 'upper-back' ? ['lats', 'upper-back'] : [m])))] : list
  const [primaries, setPrimaries] = useState<string[]>(() => {
    if (existing && Array.isArray(existing.primaries) && existing.primaries.length)
      return fromLegacy([...existing.primaries])
    if (existing?.bp === 'cardio') return ['cardiovascular system']
    const norm = hasExplicitMuscleMetadata(existing || {}) ? muscleGroupsOf(existing || {}) : []
    return norm[0] ? [norm[0]] : []
  })
  const [secondaries, setSecondaries] = useState<string[]>(() => {
    if (existing && Array.isArray(existing.primaries) && existing.primaries.length)
      return fromLegacy([...(existing.secondaries || [])])
    const norm = hasExplicitMuscleMetadata(existing || {}) ? muscleGroupsOf(existing || {}) : []
    return norm.slice(1)
  })
  // Every primary chip this sheet saw a tap on, in that order. `primaries` alone cannot say what the
  // user reached for first: an existing exercise seeds it in the map's order, because that is how the
  // muscles are stored. The taps are the only record of the user's own order, and they decide the
  // target when the one the exercise had is un-ticked.
  const [primaryTaps, setPrimaryTaps] = useState<string[]>([])
  // The map's muscles, plus the whole shoulder while an older exercise still names it.
  const chipMuscles = [...primaries, ...secondaries].includes('deltoids')
    ? inMuscleOrder([...MUSCLES, 'deltoids'])
    : MUSCLES
  const togglePrimary = (value: string) => {
    setPrimaryTaps((current) => [...current, value])
    setPrimaries((current) => (current.includes(value) ? current.filter((m) => m !== value) : [...current, value]))
  }
  const toggleSecondary = (value: string) =>
    setSecondaries((current) => (current.includes(value) ? current.filter((m) => m !== value) : [...current, value]))
  const save = () => {
    const name = n.trim()
    if (!name) {
      toast('Give it a name')
      return
    }
    if (!bp) {
      toast('Pick a body part')
      return
    }
    if (!eq) {
      toast('Pick equipment')
      return
    }
    // An exercise kept under its own name is not a duplicate, even when the catalogue has one
    // spelled the same (an older custom "trap bar deadlift"): only a new or changed name is checked.
    const renamed =
      !existing ||
      name.toLowerCase() !==
        String(existing.n || '')
          .trim()
          .toLowerCase()
    const dup =
      renamed && allExercises(S()).find((e) => e.n.toLowerCase() === name.toLowerCase() && e.id !== existing?.id)
    if (dup) {
      toast(`“${dup.n}” already exists`)
      return
    }
    const d = desc.trim().slice(0, 1000)
    // An empty field removes the link; anything else has to be a web address.
    const link = url.trim() ? cleanUrl(url) : null
    if (url.trim() && !link) {
      toast('That link is not a web address')
      return
    }
    const keepMedia = !!existing && !mediaTouched
    const ref = keepMedia ? null : normalizeMediaRef(media)
    // Stored in the map's order, not the order the chips were tapped in — the tags on the exercise
    // used to shuffle with every edit.
    const prim = bp === 'cardio' ? ['cardiovascular system'] : inMuscleOrder(primaries)
    const sm = inMuscleOrder(secondaries.filter((m) => !prim.includes(m)))
    const groups = [...prim, ...sm]
    // The one-word target (the library row, the picker, the Muscles view) is not the sorted list's
    // head — a hip thrust with Traps as an extra primary is not a Traps exercise. It is the primary
    // tapped first, and an edit keeps the exercise's target as long as that muscle is still a primary.
    // Once that muscle is gone the next answer is the first one tapped here that survived — a tap that
    // only turned a chip off says nothing and is skipped with it. The sorted list is the last resort,
    // for the user who drops the target and adds nothing in its place.
    const tg =
      existing?.tg && prim.includes(existing.tg)
        ? existing.tg
        : primaryTaps.find((m) => prim.includes(m)) || prim[0] || ''
    let id = existing?.id
    const extra = (c: CustomExercise) => {
      c.aliases = normalizeAliases(aliases)
      if (kit.length) c.kit = kit
      else delete c.kit
      if (!keepMedia) {
        if (ref) c.media = ref
        else delete c.media
      }
      if (link) c.url = link
      else delete c.url
    }
    if (existing)
      update((s) => {
        const c = (s.customEx || []).find((x) => x.id === id)
        if (c) {
          c.n = name
          c.bp = bp
          c.desc = d
          c.tg = tg
          c.sm = sm
          c.muscleGroups = groups
          c.primaries = prim
          c.secondaries = sm
          c.eq = eq
          c.mv = MUSCLE_MODEL
          extra(c)
        }
      })
    else {
      const newId = 'c' + uid()
      id = newId
      update((s) => {
        const c: CustomExercise = {
          id: newId,
          n: name,
          bp,
          desc: d,
          tg,
          sm,
          muscleGroups: groups,
          primaries: prim,
          secondaries: sm,
          eq,
          custom: true,
          mv: MUSCLE_MODEL,
        }
        extra(c)
        ;(s.customEx = s.customEx || []).push(c)
      })
    }
    // The file goes to the server now rather than after the state's own debounce: another device
    // that sees the reference first shows a tile until it arrives.
    if (ref) syncMedia({ force: true })
    close()
    toast(existing ? 'Saved' : `“${name}” created`)
    const done = id ? EXIDX[id] : undefined
    if (onDone && done) onDone(done)
  }
  return (
    <>
      <h3>{existing ? 'Edit custom exercise' : 'Create your own exercise'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Name it and pick a body part. It works just like any other exercise.
      </div>
      <input
        ref={nameRef}
        className="input"
        data-tour="cx-name"
        placeholder="Exercise name"
        maxLength={80}
        value={n}
        onFocus={onNameFocus}
        onChange={(e) => setN(e.target.value)}
      />
      {aliasesOpen ? (
        <ExerciseAliasesField value={aliases} onChange={setAliases} autoFocus />
      ) : (
        <div>
          <ExerciseAliasesLink names={normalizeAliases(aliases)} onOpen={() => setAliasesOpen(true)} />
        </div>
      )}
      <div className="chips" data-tour="cx-bp" style={{ margin: '12px 0' }}>
        {BODYPARTS.map((b) => (
          <button key={b} className={'chip' + (bp === b ? ' on' : '')} onClick={() => setBp(b)}>
            {b}
          </button>
        ))}
      </div>
      <div className="chips" data-tour="cx-eq" style={{ margin: '12px 0' }}>
        {ALL_EQUIPMENT.map((k) => (
          <button key={k} className={'chip' + (eq === k ? ' on' : '')} onClick={() => setEq(k)}>
            {k}
          </button>
        ))}
        {/* An exercise made elsewhere can carry equipment the list does not have (`custom` from the
          MCP's log_workout or an older import). It stays a chip of its own, picked, so Save does not stop on "Pick equipment". */}
        {storedEq && (
          <button key={storedEq} className={'chip' + (eq === storedEq ? ' on' : '')} onClick={() => setEq(storedEq)}>
            {storedEq}
          </button>
        )}
      </div>
      <KitChips value={kit} onChange={setKit} known={knownKitList} label="Needs your own kit (optional)" />
      {bp && (
        <>
          {bp !== 'cardio' && (
            <MultiSelectRow
              title="Primary muscle groups"
              sheetTitle="Primary muscle groups"
              values={primaries}
              options={chipMuscles.map((m) => ({ value: m, label: MUSCLE_NAME[m] ?? m }))}
              onToggle={togglePrimary}
              noneLabel="No explicit muscle group"
              doneLabel="Done"
            />
          )}
          <MultiSelectRow
            title="Additional muscle groups"
            sheetTitle="Additional muscle groups"
            values={secondaries}
            options={chipMuscles
              .filter((m) => !primaries.includes(m))
              .map((m) => ({ value: m, label: MUSCLE_NAME[m] ?? m }))}
            onToggle={toggleSecondary}
            noneLabel="No explicit muscle group"
            doneLabel="Done"
          />
        </>
      )}
      {bp === 'cardio' && (
        <div className="small dim row" style={{ marginBottom: 10, gap: 5 }}>
          <Icon name="figureRun" style={{ fontSize: 'var(--fs-footnote)' }} />
          Cardio exercises log time + speed instead of weight × reps.
        </div>
      )}
      <textarea
        className="input"
        rows={4}
        maxLength={1000}
        placeholder="Description (optional): setup, cues, anything you want to remember"
        style={{ margin: '4px 0 14px' }}
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
      />
      <div data-tour="cx-media">
        <CustomMediaField media={media} url={url} onChange={onMedia} />
      </div>
      <div style={{ height: 14 }} />
      <Button variant="primary" data-tour="cx-save" onClick={save}>
        {existing ? 'Save' : 'Create exercise'}
      </Button>
      {existing && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="danger"
            icon="trash"
            onClick={() => {
              close()
              deleteCustomEx(existing)
            }}
          >
            Delete exercise
          </Button>
        </>
      )}
    </>
  )
}
export const customExSheet = (
  existing?: CustomExercise | null,
  onDone?: ((ex: Exercise) => void) | null,
  prefill?: string,
) => ui().openSheet((close) => <CustomExForm existing={existing} prefill={prefill} onDone={onDone} close={close} />)
