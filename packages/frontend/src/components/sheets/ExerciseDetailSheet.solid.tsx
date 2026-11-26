/** @jsxImportSource @solidjs/web */
// An exercise's own page: picture, tags, what you did best, the settings that belong to the exercise,
// the estimated 1RM, the steps, and what makes it go away (migration-plan.md, B4; was
// ExerciseDetailSheet.tsx). The parts still React (own media, form videos, other names, the strength
// level, the community bits, the equipment editors) are islands, listed in react-sheet-parts.ts.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exView } from '../../lib/ex-unit.ts'
import { isAssisted, isCardio } from '../../lib/exercises.ts'
import { lastEntryFor } from '../../lib/history.ts'
import { descFor, instrFor } from '../../lib/exercise-details.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { youtubeSearchUrl } from '../../lib/youtube.ts'
import { createExerciseDetails } from '../../primitives/create-exercise-details.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles } from '../../sheets.styles.ts'
import Button from '../Button.solid.tsx'
import Media from '../Media.solid.tsx'
import { addToRoutineSheet } from './AddToRoutineSheet.solid.tsx'
import DetailBest from './detail/DetailBest.solid.tsx'
import DetailEnd from './detail/DetailEnd.solid.tsx'
import DetailSettings from './detail/DetailSettings.solid.tsx'
import DetailTags from './detail/DetailTags.solid.tsx'
import FavButton from './detail/FavButton.solid.tsx'
import OneRM from './detail/OneRM.solid.tsx'
import { exerciseHistorySheet } from './ExerciseHistorySheet.solid.tsx'
import { customExSheet } from './CustomExSheet.solid.tsx'
import {
  CommunityBits,
  ExerciseAliasesEditor,
  FormVideosSection,
  openExternal,
  OwnExerciseMedia,
  StrengthLevelBlock,
} from './shared/react-sheet-parts.ts'
import { type Ex, ownEx } from './shared/store.ts'

function ExerciseDetail(props: { ex: Ex; close: () => void }) {
  // The description and steps arrive in their own chunk the first time a sheet asks.
  const details = createExerciseDetails()
  const desc = createMemo(() => (details(), descFor(props.ex)))
  const steps = createMemo(() => (details(), instrFor(props.ex)))
  // The best and last time in the exercise's own weight unit (#657).
  const S = useStore.select((s) => s.S)
  const st = createMemo(() => exView(S(), props.ex.id))
  const hasLast = createMemo(() => !!lastEntryFor(st(), props.ex.id))
  const edit = (own: Parameters<typeof customExSheet>[0]) => {
    props.close()
    customExSheet(own)
  }
  return (
    <>
      <div class="row between" style={{ gap: '8px', 'align-items': 'flex-start' }}>
        <h3 class={'exdetail-name ' + exerciseNameClass(props.ex)}>{exerciseNameFor(props.ex)}</h3>
        <FavButton id={props.ex.id} />
      </div>
      <Media ex={props.ex} />
      <DetailTags ex={props.ex} />
      <ReactIsland component={ExerciseAliasesEditor} props={{ ex: props.ex }} />
      {/* Your own photo or video on a built-in exercise (#259, #534): shown instead of the animation
        or beside it, private to your account (components/OwnExerciseMedia.tsx). */}
      <ReactIsland component={OwnExerciseMedia} props={{ ex: props.ex }} />
      <Show when={desc()}>
        <div class="exnote">{desc()}</div>
      </Show>
      <DetailBest exId={props.ex.id} st={st()} />
      <Button
        variant="primary"
        icon="plus"
        style={{ margin: '10px 0 4px' }}
        onClick={() => addToRoutineSheet(props.ex)}
      >
        Add to my plan
      </Button>
      <Show when={hasLast()}>
        <Button icon="history" style={{ 'margin-top': '4px' }} onClick={() => exerciseHistorySheet(props.ex.id)}>
          History
        </Button>
      </Show>
      <ReactIsland component={FormVideosSection} props={{ exId: props.ex.id }} />
      {/* Edit is an ordinary button with the others; Delete waits at the very end, apart (P6). */}
      <Show when={ownEx(props.ex) ? props.ex : null}>
        {(own) => (
          <Button icon="pencil" style={{ 'margin-top': '8px' }} onClick={() => edit(own())}>
            Edit
          </Button>
        )}
      </Show>
      <DetailSettings ex={props.ex} st={st()} />
      {/* Beginner to Elite for the main lifts, from the best estimated 1RM against body weight
        (lib/strength-level.ts). Hidden without a weigh-in. */}
      <ReactIsland component={StrengthLevelBlock} props={{ exId: props.ex.id }} />
      {/* No one-rep max on an assistance machine: the load is the help you were given, so the
        calculator would answer "your 1RM is 23 kg" about a number that gets smaller as you get
        stronger (issue #232). Cardio has none for the same kind of reason. */}
      <Show when={!isCardio(props.ex) && !isAssisted(props.ex)}>
        <OneRM ex={props.ex} />
      </Show>
      <Show when={steps().length > 0}>
        <h4 class="sec">How to</h4>
        <ol {...sx('steps-list', styles.stepsList)}>
          <For each={steps()}>{(s) => <li>{s}</li>}</For>
        </ol>
      </Show>
      {/* A YouTube search for the exercise, opened after the tap and only then (lib/youtube.ts). A
        video link of the exercise's own stays first, in the media above. */}
      <Show when={youtubeSearchUrl(props.ex)}>
        {(url) => (
          <Button variant="ghost" icon="play" style={{ 'margin-top': '6px' }} onClick={() => openExternal(url())}>
            Watch on YouTube
          </Button>
        )}
      </Show>
      {/* The community library: where a copy came from, and tips from people on this server. */}
      <ReactIsland component={CommunityBits} props={{ ex: props.ex }} />
      <DetailEnd ex={props.ex} st={st()} close={props.close} />
    </>
  )
}

export const exerciseDetailSheet = (ex: Ex) => openSolidSheet((close) => <ExerciseDetail ex={ex} close={close} />)
