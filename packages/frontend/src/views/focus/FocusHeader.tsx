/** @jsxImportSource @solidjs/web */
// The head of the Solid Focus card: the exercise, what the set is, its details and its menu.
import { Show } from 'solid-js'
import Glyph from '../../components/Glyph.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { menuSheet } from '../../components/sheets/MenuSheet.solid.tsx'
import {
  barWeightSheet,
  exerciseDetailSheet,
  exerciseHistorySheet,
  exerciseNoteSheet,
} from '../../components/sheets/solid-sheets-lazy.ts'
import { exerciseNameClass } from '../../lib/exercise-name.ts'
import { isFailureSet, isWarmupRow } from '../../lib/workout-model.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { exerciseMenu } from './focus-menus.ts'
import { openExternal } from '../../components/custom-media-core.ts'

export default function FocusHeader(props: { f: Focus }) {
  const f = props.f
  const openMenu = () =>
    menuSheet(exerciseMenu(f.at(), { exerciseNoteSheet, exerciseHistorySheet, barWeightSheet, openExternal }))
  return (
    <header {...sx(null, x.cardHeader)}>
      <h2 {...sx(exerciseNameClass(f.ex()), x.title)}>{f.name()}</h2>
      <button class="iconbtn" aria-label="Details" onClick={() => exerciseDetailSheet(f.ex())}>
        <Icon name="info" />
      </button>
      <Show when={isWarmupRow(f.set())}>
        <Glyph icon="flame" emoji="🔥" class={sx(null, x.warmup).class} label="Warm-up" />
      </Show>
      <Show when={isFailureSet(f.set())}>
        <span {...sx('focus-failure', x.failure)} role="img" aria-label="Taken to failure">
          F
        </span>
      </Show>
      <button class="iconbtn" aria-label="More" onClick={openMenu}>
        <Icon name="more" />
      </button>
    </header>
  )
}
