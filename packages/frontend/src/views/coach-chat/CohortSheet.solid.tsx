/** @jsxImportSource @solidjs/web */
/**
 * How you sit against everyone else on this instance: medians only, at least three people
 * sharing, nothing that identifies anyone. The admin turns it on for the instance; each person
 * turns it on for themselves; a person who does not share sees nothing either.
 */
import * as stylex from '@stylexjs/stylex'
import { createSignal, onCleanup, onSettled, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { requestErrorText } from '../../lib/request-error.ts'
import { sameSession } from '../../data/index.solid.ts'
import { cohortStats, setCohortShare, type CohortView } from '../../components/coach/coach-requests.ts'
import { Switch, Section, Row } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as cc } from '../CoachChat.styles.ts'
import CohortFigures from './CohortFigures.solid.tsx'

export default function CohortSheet() {
  const unit = useStore.select((s) => s.S.unit)
  // Read on purpose (opening, after the switch), so the sheet shows at once and fills in.
  const [d, setD] = createSignal<CohortView | null>(null)
  const [busy, setBusy] = createSignal(false)
  let gone = false
  onCleanup(() => (gone = true))
  // Another account signed in since: neither its numbers nor its errors are this sheet's.
  const mine = sameSession()
  const failed = (e: unknown, line: string) => {
    if (mine()) useUI.getState().toast(requestErrorText(e, {}, line))
  }
  const load = () =>
    cohortStats()
      .then((v) => {
        if (!gone && mine()) setD(v)
      })
      .catch((e: unknown) => {
        failed(e, 'Could not load')
        if (!gone && mine()) setD({ ok: false })
      })
  onSettled(() => {
    void load()
  })
  const share = async (v: boolean) => {
    setBusy(true)
    try {
      // The server keeps who shares (POST /api/coach/cohort/share); `load` reads it back. This
      // used to write the boolean into S.coach.share as well, which is the map of what the Coach
      // may read (CoachSees.solid.tsx), so a tap here reset those choices.
      await setCohortShare(v)
      await load()
    } catch (e) {
      failed(e, 'Could not save')
    }
    if (!gone) setBusy(false)
  }
  const sharing = () => !!d()?.sharing
  return (
    <div {...stylex.attrs(cc.menu)}>
      <h3>Compare with others here</h3>
      <Section footer="Only medians across everyone who shares, never a name, a body weight or a single session. Turning this off removes you from the numbers immediately.">
        <Row
          icon="person"
          iconTint="var(--teal)"
          title="Include me"
          subtitle={sharing() ? 'Your lifts count towards the medians' : 'Off. You see nothing and share nothing'}
        >
          <Switch checked={sharing()} disabled={busy() || !d()} onChange={(v) => void share(v)} />
        </Row>
      </Section>
      <Show when={d()} fallback={<div {...sx(null, cc.empty)}>Loading…</div>}>
        {(v) => (
          <Show when={sharing()}>
            <CohortFigures d={v()} unit={unit()} />
          </Show>
        )}
      </Show>
      <div style={{ height: '10px' }} />
    </div>
  )
}
