/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import type { ProfileState } from '../../store/useStore.ts'
import { fmtDate } from '../../lib/format.ts'
import { sessionInsights } from '../../lib/coach-insights.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { COACH_FIELDS } from '../../components/coach/coach-fields.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import { DEBRIEF_LISTS, debriefScore, scoreWord, type DebriefData } from './debrief-list.ts'
import { debriefWorkoutOf } from './proposal-data.ts'
import DebriefFigures from './DebriefFigures.solid.tsx'

export default function DebriefBody(props: { p: DebriefData; S: ProfileState }) {
  const S = createProfileView(() => props.S, COACH_FIELDS.insights)
  const w = createMemo(() => debriefWorkoutOf(props.p.workout))
  const live = createMemo(() => {
    const { id } = w()
    return sessionInsights(S(), (S().workouts || []).find((x) => x.id === id) || null)
  })
  const score = createMemo(() => debriefScore(props.p.score))
  return (
    <>
      <Show when={score()}>
        {(s) => (
          <div {...sx(null, cc.score)}>
            <div {...sx('deb-ring', cc.ring)} style={{ '--pct': String(s() / 10) }}>
              <span {...sx(null, cc.ringValue)}>{s()}</span>
              <small {...sx(null, cc.ringOf)}>/10</small>
            </div>
            <div {...sx(null, cc.scoreText)}>
              <b {...sx(null, cc.scoreTitle)}>{scoreWord(s())}</b>
              <span {...sx(null, cc.scoreSub)}>
                {w().name || 'Workout'}
                {w().d ? ' · ' + fmtDate(w().d) : ''}
              </span>
            </div>
          </div>
        )}
      </Show>
      <Show when={live()}>{(l) => <DebriefFigures live={l()} name={w().name} unit={S().unit} />}</Show>
      <For each={DEBRIEF_LISTS}>
        {(list) => (
          <Show when={props.p[list.key]?.length}>
            <div {...sx(null, cc.list)}>
              <div {...sx(null, cc.listHead)} style={{ color: list.tint }}>
                <Icon name={list.icon} {...sx(null, cc.listHeadIcon)} />
                {list.title}
              </div>
              <For each={props.p[list.key] ?? []} keyed={false}>
                {(x) => <div {...sx(null, cc.item)}>{x()}</div>}
              </For>
            </div>
          </Show>
        )}
      </For>
    </>
  )
}
