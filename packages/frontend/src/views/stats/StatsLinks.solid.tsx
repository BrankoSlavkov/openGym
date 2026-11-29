/** @jsxImportSource @solidjs/web */
// The pages behind Stats as one grouped list (stats redesign): they were four cards with a
// paragraph and an Open button each, dressed as content. Under Body, where two of them live;
// with the Body module off, at the end of Lifts, without the two that are Body's.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { dayPhotosOf, serverTakesDayPhotos } from '../../lib/day-photos.ts'
import { fmtDate, todayISO } from '../../lib/format.ts'
import { nav } from '../../lib/nav.ts'
import { wrappedYears } from '../../lib/wrapped.ts'
import { openWrapped, openMonthStory } from '../../lib/wrapped-ui.ts'
import { offeredMonth, monthLabel } from '../../lib/month-story.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { Row } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'

export default function StatsLinks(props: { S: ProfileState; bodyOn: boolean; motivationOn: boolean }) {
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const log = createProfileView(() => props.S, ['workouts'], { daily: true })
  const trained = () => props.S.workouts.length > 0
  const years = createMemo(() => (props.motivationOn ? wrappedYears(log()).slice(0, 4) : []))
  // Your month (v1.4.5): last month's story once it is over, this month's so far before that.
  const month = createMemo(() => (props.motivationOn ? offeredMonth(log(), todayISO()) : null))
  // Also before the first workout wherever a photo can be filed under a day: else the gallery,
  // and its camera, could not be reached to add the very first one.
  const photos = createMemo(
    () => trained() || dayPhotosOf(props.S).length > 0 || serverTakesDayPhotos(user(), config()),
  )
  const measured = () => {
    const list = props.S.measurements
    return list?.length ? fmtDate(list[list.length - 1]?.d, true) : null
  }
  return (
    <>
      <h4 class="sec">More</h4>
      <div class="sect-b stats-links" data-stats-links="true">
        <Show when={props.bodyOn}>
          <Row
            title="Body measurements"
            accessory="chevron"
            tour="stats-measure"
            class="stats-link"
            value={measured()}
            onClick={() => nav('/measurements')}
          />
          <Show when={photos()}>
            <Row
              title="Progress photos"
              accessory="chevron"
              class="stats-link"
              onClick={() => nav('/progress-photos')}
            />
          </Show>
        </Show>
        <Show when={trained()}>
          <Row
            title="Structural balance"
            subtitle="See which lift is holding back the rest."
            accessory="chevron"
            class="stats-link"
            onClick={() => nav('/structural-balance')}
          />
        </Show>
        {/* Every note in one feed (views/Journal.solid.tsx): workouts, sets, exercises, check-ins, days off. */}
        <Row
          title="Journal"
          subtitle="Every note you wrote, in one place."
          accessory="chevron"
          class="stats-link"
          onClick={() => nav('/journal')}
        />
        <Row
          title="Tools"
          subtitle="1RM table, RPE load, DOTS, BMI, body fat, pace."
          accessory="chevron"
          class="stats-link"
          onClick={() => nav('/tools')}
        />
        <Show when={month()}>
          {(m) => (
            <Row
              title="Your month"
              value={m() === todayISO().slice(0, 7) ? 'So far' : monthLabel(m())}
              accessory="chevron"
              class="stats-link month-story"
              onClick={() => openMonthStory(m())}
            />
          )}
        </Show>
        <For each={years()}>
          {(y) => (
            <Row
              title="Your year"
              value={y === new Date().getFullYear() ? 'So far' : String(y)}
              accessory="chevron"
              class="stats-link"
              onClick={() => openWrapped(y)}
            />
          )}
        </For>
      </div>
    </>
  )
}
