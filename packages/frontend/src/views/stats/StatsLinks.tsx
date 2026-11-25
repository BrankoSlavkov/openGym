import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { dayPhotosOf, serverTakesDayPhotos } from '../../lib/day-photos.ts'
import { fmtDate, todayISO } from '../../lib/format.ts'
import { wrappedYears } from '../../lib/wrapped.ts'
import { openWrapped, openMonthStory } from '../../lib/wrapped-ui.ts'
import { offeredMonth, monthLabel } from '../../lib/month-story.ts'
import { Row } from '../../components/ui.tsx'
import type { ProfileState } from '../../store/useStore.ts'

export default function StatsLinks({
  S,
  bodyOn,
  motivationOn,
}: {
  S: ProfileState
  bodyOn: boolean
  motivationOn: boolean
}) {
  const nav = useNavigate()
  const photoUser = useStore((s) => s.user)
  const photoConfig = useStore((s) => s.config)
  const workouts = S.workouts
  const wrapped = motivationOn ? wrappedYears(S).slice(0, 4) : []
  // Your month (v1.4.5): last month's story once it is over, this month's so far before that.
  const storyMonth = motivationOn ? offeredMonth(S, todayISO()) : null
  const thisYear = new Date().getFullYear()
  // The pages behind Stats as one grouped list (stats redesign): they were four cards with a
  // paragraph and an Open button each, dressed as content. Under Body, where two of them live;
  // with the Body module off, at the end of Lifts, without the two that are Body's.
  const linkRows = [
    bodyOn && (
      <Row
        key="m"
        title="Body measurements"
        accessory="chevron"
        tour="stats-measure"
        className="stats-link"
        value={S.measurements?.length ? fmtDate(S.measurements[S.measurements.length - 1]?.d, true) : null}
        onClick={() => nav('/measurements')}
      />
    ),
    // Also before the first workout wherever a photo can be filed under a day: else the gallery,
    // and its camera, could not be reached to add the very first one.
    bodyOn && (workouts.length > 0 || dayPhotosOf(S).length > 0 || serverTakesDayPhotos(photoUser, photoConfig)) && (
      <Row
        key="p"
        title="Progress photos"
        accessory="chevron"
        className="stats-link"
        onClick={() => nav('/progress-photos')}
      />
    ),
    workouts.length > 0 && (
      <Row
        key="b"
        title="Structural balance"
        subtitle="See which lift is holding back the rest."
        accessory="chevron"
        className="stats-link"
        onClick={() => nav('/structural-balance')}
      />
    ),
    // Every note in one feed (views/Journal.jsx): workouts, sets, exercises, check-ins, days off.
    <Row
      key="j"
      title="Journal"
      subtitle="Every note you wrote, in one place."
      accessory="chevron"
      className="stats-link"
      onClick={() => nav('/journal')}
    />,
    <Row
      key="t"
      title="Tools"
      subtitle="1RM table, RPE load, DOTS, BMI, body fat, pace."
      accessory="chevron"
      className="stats-link"
      onClick={() => nav('/tools')}
    />,
    storyMonth && (
      <Row
        key="month"
        title="Your month"
        value={storyMonth === todayISO().slice(0, 7) ? 'So far' : monthLabel(storyMonth)}
        accessory="chevron"
        className="stats-link month-story"
        onClick={() => openMonthStory(storyMonth)}
      />
    ),
    ...wrapped.map((y) => (
      <Row
        key={y}
        title="Your year"
        value={y === thisYear ? 'So far' : String(y)}
        accessory="chevron"
        className="stats-link"
        onClick={() => openWrapped(y)}
      />
    )),
  ].filter(Boolean)
  return linkRows.length > 0 ? (
    <>
      <h4 className="sec">More</h4>
      <div className="sect-b stats-links" data-stats-links>
        {linkRows}
      </div>
    </>
  ) : null
}
