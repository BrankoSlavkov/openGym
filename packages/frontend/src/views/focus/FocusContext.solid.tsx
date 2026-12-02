/** @jsxImportSource @solidjs/web */
// What there is to know about the exercise on the Solid Focus card: its tags and tempo, the notes,
// the last time and why today's numbers are what they are.
import { createMemo, Show } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { exerciseNameText, fmtDate } from '../../lib/format.ts'
import { progressionGuidance } from '../../lib/progression-copy.ts'
import { guideReps, tempoOf } from '../../lib/tempo.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { TempoTag, tempoGuideSheet } from './react-focus-parts.ts'

export default function FocusContext(props: { f: Focus }) {
  const f = props.f
  const tempo = createMemo(() => (f.mode() === 'reps' ? tempoOf(f.entry().target, f.set()) : null))
  const policy = createMemo(() => progressionGuidance(f.entry().plan)?.policyLabel)
  const openGuide = () =>
    tempoGuideSheet({
      tempo: tempoOf(f.entry().target, f.set()),
      reps: guideReps(f.set(), f.entry().target),
      name: exerciseNameText(f.ex()),
    })
  return (
    <div {...sx(null, x.context)}>
      <div {...sx(null, x.tags)}>
        <Show when={f.mode() === 'cardio'}>
          <span class="tag acc">Cardio</span>
        </Show>
        <Show when={f.sided()}>
          <span class="tag acc">Per side</span>
        </Show>
        <Show when={tempo()}>
          {(t) => <ReactIsland component={TempoTag} props={{ tempo: t(), onClick: openGuide }} />}
        </Show>
        <Show when={f.ex().tg || f.ex().bp}>{(tag) => <span class="tag">{tag()}</span>}</Show>
        <Show when={f.ex().eq}>{(tag) => <span class="tag">{tag()}</span>}</Show>
      </div>
      <Show when={f.entry().target?.note}>{(note) => <div {...sx(null, x.aside, x.note)}>{note()}</div>}</Show>
      <Show when={f.pinnedNote()}>
        {(pinned) => (
          <div {...sx(null, x.aside, x.note, x.notePinned)}>
            <Icon name="flag" class={sx(null, x.noteIcon).class} />
            {`From ${fmtDate(pinned().d, true)}:`} {pinned().note}
          </div>
        )}
      </Show>
      <Show when={f.entry().note}>{(note) => <div {...sx(null, x.aside, x.note)}>{note()}</div>}</Show>
      <Show when={f.last()}>{(last) => <div {...sx(null, x.aside)}>Last time · {fmtDate(last().d)}</div>}</Show>
      <Show when={policy()}>
        {(label) => (
          <button {...sx(null, x.aside, x.guidance)} onClick={() => f.props.onProgressionSettings?.()}>
            <Icon name="lightbulb" class={sx(null, x.guidanceIcon).class} />
            {label()}
          </button>
        )}
      </Show>
    </div>
  )
}
