// "Your week" / "Your month" (lib/recap.js): the Home card, and the sheet behind it with the
// numbers, Share as image (components/ShareCard.jsx) and Save as PDF (the performance report for
// that stretch, lib/report-print.js).
import * as stylex from '@stylexjs/stylex'
import { styles } from './Recap.styles.ts'
import { useStore, DEF } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtNum, fmtVol, fmtDateRange } from '../lib/format.ts'
import { recapDue, recapOf } from '../lib/recap.ts'
import { recapCardImage } from '../lib/recap-card.ts'
import { printReport } from '../lib/report-print.ts'
import ShareCardSheet from './ShareCard.tsx'
import Icon from './Icon.tsx'
import CardHead from './CardHead.tsx'
import { Button } from './ui.tsx'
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

/** Home: the recap due today, or nothing. */
export function RecapHomeCard({ S }: { S: AppState }) {
  const update = useStore((s) => s.update)
  const r = recapDue(S)
  if (!r) return null
  const dismiss = () =>
    update((s) => {
      s.recapSeen = r.key
    })
  // The card is not a button: its text is (CardHead open), and the × sits beside it (card dismiss pass).
  return (
    <div className="card tap-host recap-card" data-recap={r.kind}>
      <CardHead
        icon="chart"
        tint="var(--purple)"
        eyebrow={datesOf(r)}
        title={titleOf(r)}
        sub={lineOf(r, S.unit ?? DEF.unit)}
        open={{ onClick: () => recapSheet(r), haspopup: 'dialog' }}
        action={
          <button type="button" className="iconbtn" aria-label="Put it away" onClick={dismiss}>
            <Icon name="xmark" />
          </button>
        }
      />
    </div>
  )
}

function RecapSheet({ period, close }: { period: RecapPeriod; close: () => void }) {
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const r = recapOf(S, period)
  const tiles = tilesOf(r, S.unit)
  const words = { title: titleOf(r), dates: datesOf(r), tiles, top: topOf(r) }
  const shareImage = () =>
    useUI
      .getState()
      .openSheet((c) => (
        <ShareCardSheet
          title={titleOf(r)}
          close={c}
          toast={(m) => useUI.getState().toast(m)}
          name={`opengym-${r.kind}-${r.from}.png`}
          shareTitle={titleOf(r)}
          render={(pref) => recapCardImage(words, pref)}
        />
      ))
  const pdf = () => printReport(S, { range: 'custom', from: r.from, to: r.to, owner: user?.name || '' })
  return (
    <>
      <div className="lbl2">{datesOf(r)}</div>
      <h3 style={{ marginTop: 2 }}>{titleOf(r)}</h3>
      <div className={'recap-tiles ' + stylex.props(styles.recapTiles).className}>
        {tiles.map((tile) => (
          <div key={tile.label} className={'recap-tile ' + stylex.props(styles.recapTile).className}>
            <div className={'recap-v ' + stylex.props(styles.recapV).className}>{tile.value}</div>
            <div className="small muted">{tile.label}</div>
          </div>
        ))}
      </div>
      {r.top && (
        <div className="small muted recap-most">
          <Icon name="figureStrength" />
          <span>{topOf(r)}</span>
        </div>
      )}
      {/* The month as stories (v1.4.5, lib/month-story.js), on the year's engine. */}
      {r.kind === 'month' && isOn(S, 'motivation') && (
        <>
          <Button
            variant="primary"
            icon="sparkles"
            onClick={() => {
              close()
              openMonthStory(r.from.slice(0, 7))
            }}
          >
            Play your month
          </Button>
          <div style={{ height: 8 }} />
        </>
      )}
      <Button variant={r.kind === 'month' ? 'plain' : 'primary'} icon="share" onClick={shareImage}>
        Share as image
      </Button>
      <div style={{ height: 8 }} />
      <Button icon="note" onClick={pdf}>
        Save as PDF
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Done
      </Button>
    </>
  )
}
const recapSheet = (period: RecapPeriod) => useUI.getState().openSheet((close) => <RecapSheet period={period} close={close} />)
