/** @jsxImportSource @solidjs/web */
// The import sheet for a plan file or a routines-library link: what the file holds, what was left
// out, and whether to take its weekly schedule too. Adds, never replaces routines
// (lib/plan-share.ts mergePlan, unchanged). (migration-plan.md, B8; was part of PlanFile.tsx.)
import { createSignal, Show } from 'solid-js'
import { exCount, routineCount } from '../../lib/format.ts'
import { mergePlan } from '../../lib/plan-share.ts'
import { nav } from '../../lib/nav.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import Switch from '../ui/Switch.solid.tsx'
import type { PlanBundle } from './plan-file.ts'
import { toast, update } from './shared/store.ts'

const count = (n: number, one: string, many: string) => (n === 1 ? `${n} ${one}` : `${n} ${many}`)

function PlanImport(props: { bundle: PlanBundle; close: () => void }) {
  const b = props.bundle
  const [schedule, setSchedule] = createSignal(false)
  const apply = () => {
    update((s) => mergePlan(s, b, { schedule: schedule() }))
    props.close()
    toast(
      b.routineCount === 1
        ? `Added ${b.routineCount} routine to your plan`
        : `Added ${b.routineCount} routines to your plan`,
    )
    nav('/plan')
  }
  return (
    <>
      <h3>{b.name ? `Import “${b.name}”` : 'Import this plan'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px' }}>
        {routineCount(b.routineCount)}
        {' · ' + exCount(b.exerciseCount)}
        {b.scheduledDays > 0 ? ' · ' + `scheduled on ${count(b.scheduledDays, 'day', 'days')}` : ''}
        {b.programmes?.length > 0 ? ' · ' + count(b.programmes.length, 'programme', 'programmes') : ''}
      </div>
      <div class="dim small" style={{ 'margin-bottom': '14px', 'line-height': '1.4' }}>
        These are added as new routines. Nothing you already have is touched.
      </div>
      <Show when={b.dropped > 0}>
        <div class="small" style={{ color: 'var(--gold-ink)', 'margin-bottom': '14px', 'line-height': '1.4' }}>
          {b.dropped === 1
            ? `${b.dropped} exercise in the file isn’t in your library and was left out.`
            : `${b.dropped} exercises in the file aren’t in your library and were left out.`}
        </div>
      </Show>
      <Show when={b.scheduledDays > 0}>
        <div
          class="row between"
          style={{
            padding: '10px 2px',
            'border-top': '1px solid var(--sep)',
            'border-bottom': '1px solid var(--sep)',
            'margin-bottom': '16px',
            gap: '12px',
          }}
        >
          <div>
            <div class="tt" style={{ 'font-size': 'var(--fs-subhead)' }}>
              Use this weekly schedule
            </div>
            <div class="small dim">Replaces your current Mon–Sun assignments.</div>
          </div>
          <Switch checked={schedule()} onChange={setSchedule} />
        </div>
      </Show>
      <Button variant="primary" onClick={apply}>
        Add to my plan
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

/** A plan file read by parsePlan → the import sheet. */
export const planImportSheet = (bundle: PlanBundle) =>
  openSolidSheet((close) => <PlanImport bundle={bundle} close={close} />)
