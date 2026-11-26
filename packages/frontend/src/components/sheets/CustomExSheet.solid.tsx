/** @jsxImportSource @solidjs/web */
/* ============================ custom exercises (issue #11, Solid) ============================ */
// migration-plan.md B6 (was CustomExSheet.tsx). Name + body part is all it takes; the exercise then
// behaves like any built-in one. A photo, GIF or video of your own, and a link, are optional
// (components/CustomMediaField.tsx, still React, in an island): the state keeps a small reference to
// the file, never the file itself. The checks and the write are custom-ex/custom-ex-save.ts.
import { createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { BODYPARTS } from '../../lib/exercises.ts'
import { ALL_EQUIPMENT, kitOf, knownKit } from '../../lib/equipment.ts'
import { mediaOf } from '../../lib/media-refs.ts'
import { normalizeAliases } from '../../lib/exercise-aliases.ts'
import type { CustomExercise, Exercise } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { createSheetKeyboard } from '../../primitives/create-sheet-keyboard.ts'
import Button from '../Button.solid.tsx'
import KitChips from '../KitChips.solid.tsx'
import { ExerciseAliasesField, ExerciseAliasesLink } from '../ExerciseAliasesField.solid.tsx'
import { CustomMediaField, type CustomMediaChange } from './shared/react-sheet-parts.ts'
import { deleteCustomEx } from './CustomExActions.solid.ts'
import { saveCustomEx, seedPrimaries, seedSecondaries } from './custom-ex/custom-ex-save.ts'
import CustomExMuscles from './custom-ex/CustomExMuscles.solid.tsx'

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((m) => m !== v) : [...list, v])

function ChoiceChips(props: { list: readonly string[]; value: string; tour: string; onPick: (v: string) => void }) {
  return (
    <div class="chips" data-tour={props.tour} style={{ margin: '12px 0' }}>
      <For each={props.list}>
        {(k) => (
          <button class={['chip', { on: props.value === k }]} onClick={() => props.onPick(k)}>
            {k}
          </button>
        )}
      </For>
    </div>
  )
}

function CustomExForm(props: {
  existing?: CustomExercise | null
  /** The name to start from (what was searched for). */
  prefill?: string
  onDone?: ((ex: Exercise) => void) | null
  close: () => void
}) {
  const existing = untrack(() => props.existing) || null
  let nameEl: HTMLInputElement | undefined
  const onNameFocus = createSheetKeyboard(() => nameEl)
  const [n, setN] = createSignal(existing ? existing.n : untrack(() => props.prefill) || '')
  const [aliases, setAliases] = createSignal(normalizeAliases(existing?.aliases).join(', '))
  const [aliasesOpen, setAliasesOpen] = createSignal(false)
  const [bp, setBp] = createSignal(existing ? existing.bp : '')
  const [eq, setEq] = createSignal(existing ? existing.eq || '' : '')
  // Your own kit it needs (#323): it then shows only at gyms whose profile has it.
  const [kit, setKit] = createSignal(kitOf(existing))
  const knownKitList = knownKit(useStore.getState().S)
  // An exercise made elsewhere can carry equipment the list does not have (`custom` from the MCP's
  // log_workout or an older import). It stays a chip of its own, so Save does not stop on "Pick equipment".
  const storedEq =
    existing && typeof existing.eq === 'string' && existing.eq && !ALL_EQUIPMENT.includes(existing.eq)
      ? existing.eq
      : null
  const [desc, setDesc] = createSignal(existing ? existing.desc || '' : '')
  const [media, setMedia] = createSignal(mediaOf(existing))
  // Whether this form changed the media at all: an untouched edit writes back what the exercise had.
  const [mediaTouched, setMediaTouched] = createSignal(false)
  const [url, setUrl] = createSignal(existing && typeof existing.url === 'string' ? existing.url : '')
  const onMedia = (patch: CustomMediaChange) => {
    if ('media' in patch) {
      setMedia(patch.media)
      setMediaTouched(true)
    }
    if ('url' in patch) setUrl(patch.url)
  }
  const [primaries, setPrimaries] = createSignal(seedPrimaries(existing))
  const [secondaries, setSecondaries] = createSignal(seedSecondaries(existing))
  // Every primary chip this sheet saw a tap on, in that order: they decide the target.
  const [primaryTaps, setPrimaryTaps] = createSignal<string[]>([])
  const togglePrimary = (value: string) => {
    setPrimaryTaps((current) => [...current, value])
    setPrimaries((current) => toggle(current, value))
  }
  const save = () => {
    const done = saveCustomEx(existing, {
      n: n(),
      aliases: aliases(),
      bp: bp(),
      eq: eq(),
      kit: kit(),
      desc: desc(),
      media: media(),
      mediaTouched: mediaTouched(),
      url: url(),
      primaries: primaries(),
      secondaries: secondaries(),
      primaryTaps: primaryTaps(),
    })
    if (done === false) return
    props.close()
    if (props.onDone && done) props.onDone(done)
  }
  return (
    <>
      <h3>{existing ? 'Edit custom exercise' : 'Create your own exercise'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Name it and pick a body part. It works just like any other exercise.
      </div>
      <input
        ref={(el) => (nameEl = el)}
        class="input"
        data-tour="cx-name"
        placeholder="Exercise name"
        maxlength={80}
        value={n()}
        onFocus={onNameFocus}
        onInput={(e) => setN(e.currentTarget.value)}
      />
      <Show
        when={aliasesOpen()}
        fallback={
          <div>
            <ExerciseAliasesLink names={normalizeAliases(aliases())} onOpen={() => setAliasesOpen(true)} />
          </div>
        }
      >
        <ExerciseAliasesField value={aliases()} onChange={setAliases} autoFocus />
      </Show>
      <ChoiceChips list={BODYPARTS} value={bp()} tour="cx-bp" onPick={setBp} />
      <ChoiceChips
        list={storedEq ? [...ALL_EQUIPMENT, storedEq] : ALL_EQUIPMENT}
        value={eq()}
        tour="cx-eq"
        onPick={setEq}
      />
      <KitChips value={kit()} onChange={setKit} known={knownKitList} label="Needs your own kit (optional)" />
      <CustomExMuscles
        bp={bp()}
        primaries={primaries()}
        secondaries={secondaries()}
        onPrimary={togglePrimary}
        onSecondary={(m) => setSecondaries((current) => toggle(current, m))}
      />
      <textarea
        class="input"
        rows={4}
        maxlength={1000}
        placeholder="Description (optional): setup, cues, anything you want to remember"
        style={{ margin: '4px 0 14px' }}
        value={desc()}
        onInput={(e) => setDesc(e.currentTarget.value)}
      />
      <div data-tour="cx-media">
        <ReactIsland component={CustomMediaField} props={{ media: media(), url: url(), onChange: onMedia }} />
      </div>
      <div style={{ height: '14px' }} />
      <Button variant="primary" data-tour="cx-save" onClick={save}>
        {existing ? 'Save' : 'Create exercise'}
      </Button>
      <Show when={existing}>
        {(ex) => (
          <>
            <div style={{ height: '8px' }} />
            <Button
              variant="danger"
              icon="trash"
              onClick={() => {
                props.close()
                deleteCustomEx(ex())
              }}
            >
              Delete exercise
            </Button>
          </>
        )}
      </Show>
    </>
  )
}

export const customExSheet = (
  existing?: CustomExercise | null,
  onDone?: ((ex: Exercise) => void) | null,
  prefill?: string,
) => openSolidSheet((close) => <CustomExForm existing={existing} prefill={prefill} onDone={onDone} close={close} />)
