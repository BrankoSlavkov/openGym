/** @jsxImportSource @solidjs/web */
// "Performance report (PDF)", in Solid (migration-plan.md, F-prep; was ReportSheet.tsx): pick a stretch
// of days, get everything it adds up to on paper (lib/report-print.ts). Opened from Stats, History and
// Settings > Data.
import { createMemo, createSignal, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { reportRange, inRange } from '../lib/report.ts'
import { printReport } from '../lib/report-print.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Segmented } from './ui.solid.ts'
import ReportRangeDates from './ReportRangeDates.solid.tsx'

const RANGES = [
  { value: '7d', label: '7 days' },
  { value: '4w', label: '4 weeks' },
  { value: '3m', label: '3 months' },
  { value: 'custom', label: 'Custom' },
]

function ReportSheet(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const today = todayISO()
  const [range, setRange] = createSignal('4w')
  const [from, setFrom] = createSignal(reportRange('4w', { today }).from)
  const [to, setTo] = createSignal(today)
  const r = createMemo(() => reportRange(range(), { from: from(), to: to(), today }))
  const count = createMemo(() => inRange(S(), r()).length)
  const make = () => {
    const owner = useStore.getState().user?.name || ''
    const { from: f, to: t } = r()
    props.close()
    void printReport(S(), { range: range(), from: f, to: t, owner })
  }
  return (
    <>
      <h3>Performance report</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Your training on paper: totals, charts, new bests and every set. Frame it, print it or send it to your coach.
      </div>
      <Segmented value={range()} onChange={setRange} options={RANGES} />
      <Show when={range() === 'custom'}>
        <ReportRangeDates from={from()} to={to()} today={today} setFrom={setFrom} setTo={setTo} />
      </Show>
      <div class="small dim" style={{ margin: '10px 2px 14px' }} data-report-summary>
        {(r().from === r().to
          ? fmtDate(r().from, true, true)
          : fmtDate(r().from, false, true) + ' – ' + fmtDate(r().to, false, true)) +
          ' · ' +
          (count() === 1 ? `${count()} workout` : `${count()} workouts`)}
      </div>
      <Button variant="primary" icon="note" onClick={make}>
        Create PDF
      </Button>
    </>
  )
}

export const reportSheet = () => openSolidSheet((close) => <ReportSheet close={close} />)
