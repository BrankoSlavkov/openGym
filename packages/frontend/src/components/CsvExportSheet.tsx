/** @jsxImportSource @solidjs/web */
// "Export as spreadsheet (CSV)" (#647), in Solid (migration-plan.md, F-prep; was CsvExportSheet.tsx):
// pick a stretch of days, then the workouts (one row per set) or body weight and measurements (one
// row per day) as a CSV download. The files are lib/export-csv.ts's, unchanged.
import { createMemo, createSignal, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, fmtDate } from '../lib/format.ts'
import { reportRange } from '../lib/report.ts'
import { workoutsCSV, bodyCSV, csvCounts } from '../lib/export-csv.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Segmented } from './ui.solid.ts'
import ReportRangeDates from './ReportRangeDates.solid.tsx'

const RANGES = [
  { value: 'all', label: 'All' },
  { value: '3m', label: '3 months' },
  { value: '4w', label: '4 weeks' },
  { value: 'custom', label: 'Custom' },
]

async function saveCSV(text: string, name: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

const plural = (n: number, one: string, many: string) => (n === 1 ? `${n} ${one}` : `${n} ${many}`)

function CsvExportSheet(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const today = todayISO()
  const [range, setRange] = createSignal('all')
  const [from, setFrom] = createSignal(reportRange('4w', { today }).from)
  const [to, setTo] = createSignal(today)
  // "All" is no range at all, so a first workout from years ago is in without picking a date.
  const r = createMemo(() =>
    range() === 'all' ? { from: null, to: null } : reportRange(range(), { from: from(), to: to(), today }),
  )
  const counts = createMemo(() => csvCounts(S(), r()))
  const save = async (kind: 'body' | 'workouts') => {
    const st = useStore.getState().S
    const text = kind === 'body' ? bodyCSV(st, r()) : workoutsCSV(st, r())
    const name = 'opengym-' + (kind === 'body' ? 'body' : 'workouts') + '-' + today + '.csv'
    props.close()
    try {
      await saveCSV(text, name)
      useUI.getState().toast?.('CSV exported')
    } catch {
      /* The browser could not start the download. */
    }
  }
  const summary = () => {
    const { from: f, to: t } = r()
    if (range() === 'all') return 'All'
    return f === t ? fmtDate(f, true, true) : fmtDate(f, false, true) + ' – ' + fmtDate(t, false, true)
  }
  return (
    <>
      <h3>Export as spreadsheet (CSV)</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        One row per set, for Excel, Sheets, your coach or another app.
      </div>
      <Segmented value={range()} onChange={setRange} options={RANGES} />
      <Show when={range() === 'custom'}>
        <ReportRangeDates from={from()} to={to()} today={today} setFrom={setFrom} setTo={setTo} />
      </Show>
      <div class="small dim" style={{ margin: '10px 2px 14px' }} data-csv-summary>
        {summary()}
      </div>
      {/* Each file says what it holds: sets don't go into the body file, weigh-ins don't go into the workouts one. */}
      <Button variant="primary" icon="share" onClick={() => void save('workouts')}>
        Workouts (CSV)
      </Button>
      <div class="small dim" style={{ margin: '4px 2px 12px' }} data-csv-count="workouts">
        {plural(counts().workouts, 'workout', 'workouts') + ' · ' + plural(counts().sets, 'set', 'sets')}
      </div>
      <Button icon="share" onClick={() => void save('body')}>
        {'Body weight & measurements (CSV)'}
      </Button>
      <div class="small dim" style={{ margin: '4px 2px 0' }} data-csv-count="body">
        {plural(counts().weighIns, 'weigh-in', 'weigh-ins') +
          (counts().measurements ? ' · ' + plural(counts().measurements, 'measurement', 'measurements') : '')}
      </div>
    </>
  )
}

export const csvExportSheet = () => openSolidSheet((close) => <CsvExportSheet close={close} />)
