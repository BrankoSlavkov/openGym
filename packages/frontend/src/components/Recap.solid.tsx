/** @jsxImportSource @solidjs/web */
// "Your week" / "Your month" (lib/recap.js): the Home card, and the sheet behind it with the
// numbers, Share as image (components/ShareCard.jsx) and Save as PDF (the performance report for
// that stretch, lib/report-print.js).
import { sx } from '../solid/sx.ts'
import { styles } from './Recap.styles.ts'
import { useStore, DEF } from '../store/useStore.ts'
import { createMemo, For, Show } from 'solid-js'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { STATS_FIELDS } from '../views/stats/stats-fields.ts'
import { useUI } from '../store/useUI.ts'
import { fmtNum, fmtVol, fmtDateRange } from '../lib/format.ts'
import { recapDue, recapOf } from '../lib/recap.ts'
import { recapCardImage } from '../lib/recap-card.ts'
import { printReport } from '../lib/report-print.ts'
import { shareCardSheet } from './sheets/solid-sheets-lazy.ts'
import Icon from './Icon.solid.tsx'
import CardHead from './CardHead.solid.tsx'
import { Button } from './ui.solid.ts'
import { openMonthStory } from '../lib/wrapped-ui.ts'
import { isOn } from '../lib/modules.ts'
import type { AppState } from '../lib/domain-types.ts'

type Recap = ReturnType<typeof recapOf>
type RecapPeriod = Parameters<typeof recapOf>[1]
const titleOf = (r: RecapPeriod) => (r.kind === 'month' ? 'Your month' : 'Your week')
const datesOf = (r: RecapPeriod) => fmtDateRange(r.from, r.to, true)

/** The four headline tiles, translated, for the sheet and the picture. */
function tilesOf(r: Recap, unit: string) {
  return [
    { label: r.workouts === 1 ? 'workout' : 'workouts', value: fmtNum(r.workouts) },
    { label: 'Volume', value: fmtVol(r.volume, unit) },
    { label: r.prs === 1 ? 'new best' : 'new bests', value: fmtNum(r.prs) },
    { label: r.streak === 1 ? 'week in a row' : 'weeks in a row', value: fmtNum(r.streak) },
  ]
}
const topOf = (r: Recap) => (r.top ? `Most work: ${r.top.name}, ${fmtNum(r.top.sets)} sets` : null)

/** One line for the Home card: "4 workouts · 12,300 kg · 2 new bests". */
function lineOf(r: Recap, unit: string) {
  return [
    r.workouts === 1 ? `${r.workouts} workout` : `${r.workouts} workouts`,
    fmtVol(r.volume, unit),
    r.prs ? (r.prs === 1 ? `${r.prs} new best` : `${r.prs} new bests`) : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

const RECAP_FIELDS = [
  ...STATS_FIELDS.streak,
  'customEx',
  'unit',
  'bodyweight',
  'volumeWarmups',
  'volumeBodyweight',
  'dbLoad',
  'oneRmFormula',
  'modules',
] as const

/** Home: the recap due today, or nothing. */
export function RecapHomeCard(props: { S: AppState }) {
  const update = useStore.getState().update
  const S = createProfileView(() => props.S, [...RECAP_FIELDS, 'recap', 'recapSeen'], { daily: true })
  const recap = createMemo(() => recapDue(S()))
  return (
    <Show when={recap()}>
      {(r) => (
        <div class="card tap-host recap-card" data-recap={r().kind}>
          <CardHead
            icon="chart"
            tint="var(--purple)"
            eyebrow={datesOf(r())}
            title={titleOf(r())}
            sub={lineOf(r(), S().unit ?? DEF.unit)}
            open={{ onClick: () => recapSheet(r()), haspopup: 'dialog' }}
            action={
              <button
                type="button"
                class="iconbtn"
                aria-label="Put it away"
                onClick={() =>
                  update((s) => {
                    s.recapSeen = r().key
                  })
                }
              >
                <Icon name="xmark" />
              </button>
            }
          />
        </div>
      )}
    </Show>
  )
}

function RecapSheet(props: { period: RecapPeriod; close: () => void }) {
  const profile = useStore.select((s) => s.S)
  const S = createProfileView(profile, RECAP_FIELDS, { daily: true })
  const r = createMemo(() => recapOf(S(), props.period))
  const tiles = createMemo(() => tilesOf(r(), S().unit))
  const shareImage = () => {
    const recap = r()
    const title = titleOf(recap)
    const words = { title, dates: datesOf(recap), tiles: tiles(), top: topOf(recap) }
    shareCardSheet({
      title,
      toast: (m) => useUI.getState().toast(m),
      name: `opengym-${recap.kind}-${recap.from}.png`,
      shareTitle: title,
      render: (pref) => recapCardImage(words, pref),
    })
  }
  const pdf = () =>
    printReport(profile(), { range: 'custom', from: r().from, to: r().to, owner: useStore.getState().user?.name || '' })
  return (
    <>
      <div class="lbl2">{datesOf(r())}</div>
      <h3 style={{ 'margin-top': '2px' }}>{titleOf(r())}</h3>
      <div class={'recap-tiles ' + sx(null, styles.recapTiles).class}>
        <For each={tiles()} keyed={false}>
          {(tile) => (
            <div class={'recap-tile ' + sx(null, styles.recapTile).class}>
              <div class={'recap-v ' + sx(null, styles.recapV).class}>{tile().value}</div>
              <div class="small muted">{tile().label}</div>
            </div>
          )}
        </For>
      </div>
      {r().top && (
        <div class="small muted recap-most">
          <Icon name="figureStrength" />
          <span>{topOf(r())}</span>
        </div>
      )}
      {/* The month as stories (v1.4.5, lib/month-story.js), on the year's engine. */}
      {r().kind === 'month' && isOn(S(), 'motivation') && (
        <>
          <Button
            variant="primary"
            icon="sparkles"
            onClick={() => {
              props.close()
              openMonthStory(r().from.slice(0, 7))
            }}
          >
            Play your month
          </Button>
          <div style={{ height: '8px' }} />
        </>
      )}
      <Button variant={r().kind === 'month' ? 'plain' : 'primary'} icon="share" onClick={shareImage}>
        Share as image
      </Button>
      <div style={{ height: '8px' }} />
      <Button icon="note" onClick={pdf}>
        Save as PDF
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}
const recapSheet = (period: RecapPeriod) => openSolidSheet((close) => <RecapSheet period={period} close={close} />)
