/** @jsxImportSource @solidjs/web */
/* Tap muscles, get a session (lib/session-builder.ts), in Solid (migration-plan.md, C7b; was
   SessionBuilder.tsx). Opened from Exercises → By muscle once a muscle or a group is picked: how long
   you have, the session it makes with a line on why each exercise is there, one exercise swapped or
   the whole thing shuffled, then Start or Save as routine. It reads the active gym, the bench, your
   own kit and what is still recovering. */
import { createMemo, createSignal, For, Show } from 'solid-js'
import type { RoutineSlot } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { uid } from '../lib/format.ts'
import { exOr } from '../lib/exercises.ts'
import { MUSCLE_NAME } from '../lib/muscles.ts'
import { groupOfTerm } from '../lib/muscle-filter.ts'
import { buildSession, swapPick, sessionRoutine, DURATIONS } from '../lib/session-builder.ts'
import { startBuiltSession } from './start/start-flow.ts'
import { exerciseDetailSheet } from './sheets/solid-sheets-lazy.ts'
import { nav } from '../lib/nav.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './SessionBuilder.styles.ts'
import Thumb from './Thumb.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button, Segmented } from './ui.solid.ts'

const termName = (term: string) => {
  const g = groupOfTerm(term)
  return g ? g.name : MUSCLE_NAME[term] || term
}
const whyLine = (why: readonly string[]) => why.join(' · ')
const amount = (c: RoutineSlot) => (c.mode === 'time' ? `${c.sets} × ${c.sec} s` : `${c.sets} × ${c.reps}`)
const listText = (muscles: readonly string[]) =>
  new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(muscles.map((m) => MUSCLE_NAME[m] ?? m))

// What the session is built from: only these parts of the state rebuild it (the React memo's deps).
const SOURCES = [
  'workouts',
  'equipProfiles',
  'activeEquipId',
  'equipFilterOn',
  'bench',
  'dumbbells',
  'customEx',
  'favEx',
] as const

function SessionBuilder(props: { terms: readonly string[]; close: () => void }) {
  const sources = SOURCES.map((k) => useStore.select((s) => s.S[k]))
  const [minutes, setMinutes] = createSignal(40)
  const [seed, setSeed] = createSignal(1)
  const [swaps, setSwaps] = createSignal<[index: number, seed: number][]>([]) // [index, seed] in order, replayed over the base
  const session = createMemo(() => {
    for (const read of sources) read()
    const S = useStore.getState().S
    let out = buildSession(S, { terms: props.terms, minutes: minutes(), seed: seed() })
    for (const [i, sd] of swaps()) out = swapPick(S, out, i, { seed: sd })
    return out
  })
  const title = () => props.terms.map(termName).join(' + ')
  const shuffle = () => {
    setSwaps([])
    setSeed((x) => x + 1)
  }
  const swapOne = (i: number) => setSwaps((list) => [...list, [i, seed() * 31 + list.length + 7]])
  const start = () =>
    startBuiltSession(
      session().picks.map((p) => p.cfg),
      title(),
      props.close,
    )
  const save = () => {
    const r = sessionRoutine(session(), { id: uid(), name: title() })
    useStore.getState().update((s) => {
      s.routines.push(r)
    })
    props.close()
    useUI.getState().toast(`Saved as “${r.name}”.`)
    nav('/plan/r/' + r.id)
  }
  const empty = () => !session().picks.length
  return (
    <div class="sb" data-session-builder>
      <h3 style={{ 'margin-bottom': '2px' }}>{`Session for ${title()}`}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        {session().profileName
          ? `Built from what “${session().profileName}” has.`
          : 'Built from the whole library. Pick a gym in Settings to narrow it.'}
      </div>
      <Segmented
        value={String(minutes())}
        onChange={(v) => {
          setSwaps([])
          setMinutes(Number(v))
        }}
        options={DURATIONS.map((m) => ({ value: String(m), label: `${m} min` }))}
      />
      <Show when={session().tired.length > 0}>
        <div class="sb-note small" data-sb-tired>
          <Icon name="figureStrength" />
          <span>
            {session().tired.length === 1
              ? `${listText(session().tired)} is still recovering, so it sits this one out.`
              : `${listText(session().tired)} are still recovering, so they sit this one out.`}
          </span>
        </div>
      </Show>
      <Show when={session().allTired}>
        <div class="sb-note small" data-sb-alltired>
          <Icon name="info" />
          <span>Everything you picked is still recovering. Here it is anyway, go easy.</span>
        </div>
      </Show>
      <Show
        when={!empty()}
        fallback={
          <div class="empty" style={{ 'margin-top': '14px' }}>
            <div class="ico">
              <Icon name="kettlebell" />
            </div>
            Nothing here trains that with the equipment you have. Try another muscle or Show all equipment.
          </div>
        }
      >
        <div class="list sb-list" style={{ 'margin-top': '14px' }}>
          <For each={session().picks}>
            {(p, i) => {
              const ex = () => exOr(p.id)
              return (
                <div class="item sb-item tap-host">
                  <Thumb ex={ex()} />
                  <button type="button" class="grow item-open tap-main" onClick={() => exerciseDetailSheet(ex())}>
                    <span class={'tt ' + exerciseNameClass(ex())}>{exerciseNameFor(ex())}</span>
                    <span class="ss">
                      {amount(p.cfg)}
                      {p.why.length ? ' · ' + whyLine(p.why) : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    class="iconbtn"
                    aria-label={`Swap ${exerciseNameFor(ex())}`}
                    title="Swap"
                    onClick={() => swapOne(i())}
                  >
                    <Icon name="swap" />
                  </button>
                </div>
              )
            }}
          </For>
        </div>
        <div class="small muted sb-total">
          {`About ${session().minutes} min, ${session().picks.length === 1 ? `${session().picks.length} exercise` : `${session().picks.length} exercises`}.`}
        </div>
      </Show>
      <div {...sx('sb-actions', styles.sbActions)}>
        <Button variant="primary" icon="play" disabled={empty()} onClick={start}>
          Start workout
        </Button>
        <div {...sx('sb-actions-2', styles.sbActions2)}>
          <Button variant="tinted" icon="shuffle" onClick={shuffle}>
            Shuffle
          </Button>
          <Button variant="tinted" icon="clipboard" disabled={empty()} onClick={save}>
            Save as routine
          </Button>
        </div>
      </div>
    </div>
  )
}

export const sessionBuilderSheet = (terms: readonly string[]) =>
  openSolidSheet((close) => <SessionBuilder terms={terms} close={close} />)
