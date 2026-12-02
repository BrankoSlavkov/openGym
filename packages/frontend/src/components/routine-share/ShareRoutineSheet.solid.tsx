/** @jsxImportSource @solidjs/web */
// "Share with a friend" (v1.4.4): a routine, or a finished workout as one, goes out as a link
// (lib/routine-link.ts) through the browser's share sheet. The routine rides in the link's fragment,
// so no server ever sees it; a routine too big for a link goes as a plan file instead.
// In Solid, in the lazy sheet chunk (migration-plan.md, C7a; was RoutineShare.tsx).
import { createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { routineLink, FROM_MAX } from '../../lib/routine-link.ts'
import type { Routine } from '../../lib/domain-types.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { Button, Switch } from '../ui.solid.ts'
import { shareAsPlanFile, shareLink } from './share-send.ts'

const toast = (m: string) => useUI.getState().toast(m)
const line = { padding: '10px 2px', 'border-top': '1px solid var(--sep)', gap: '12px' }

function ShareRoutine(props: { routine: Routine; close: () => void }) {
  const [weights, setWeights] = createSignal(false)
  const [named, setNamed] = createSignal(false)
  const [from, setFrom] = createSignal(untrack(() => useStore.getState().user?.name || ''))
  const [busy, setBusy] = createSignal(false)
  const name = () => props.routine.name || 'Routine'
  const go = async () => {
    setBusy(true)
    const st = useStore.getState().S
    const routine = props.routine
    try {
      const link = await routineLink(st, routine, { weights: weights(), from: named() ? from() : '' })
      props.close()
      if ('tooLong' in link) {
        toast('That one’s too big for a link, so it goes as a plan file.')
        await shareAsPlanFile(st, routine)
        return
      }
      await shareLink(link.url, `Here’s my ${name()} on RepLedger 💪`, name())
    } catch {
      setBusy(false)
      toast('Couldn’t make a link for this one.')
    }
  }
  return (
    <>
      <h3>Share with a friend</h3>
      <div class="dim small" style={{ 'margin-bottom': '14px', 'line-height': 1.4 }}>
        {`A link to “${name()}”. Your friend taps it and adds it to their own RepLedger. The routine rides inside the link, no server in between.`}
      </div>
      <div class="row between" style={line}>
        <div>
          <div class="tt" style={{ 'font-size': 'var(--fs-subhead)' }}>
            Include my weights
          </div>
          <div class="small dim">Off: just sets, reps and rest. They pick their own weights.</div>
        </div>
        <Switch checked={weights()} onChange={setWeights} aria-label="Include my weights" />
      </div>
      <div class="row between" style={{ ...line, 'border-bottom': named() ? 'none' : '1px solid var(--sep)' }}>
        <div>
          <div class="tt" style={{ 'font-size': 'var(--fs-subhead)' }}>
            Your name
          </div>
          <div class="small dim">So they know who it’s from.</div>
        </div>
        <Switch checked={named()} onChange={setNamed} aria-label="Your name" />
      </div>
      <Show when={named()}>
        <input
          class="input"
          style={{ margin: '4px 0 12px' }}
          maxlength={FROM_MAX}
          value={from()}
          placeholder="Your name"
          aria-label="Your name"
          onInput={(e) => setFrom(e.currentTarget.value)}
        />
      </Show>
      <div style={{ height: '14px' }} />
      <Button variant="primary" icon="share" disabled={busy()} onClick={go}>
        Share link
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}

/** The share sheet for a routine ({ name, ex: [...] }, saved or built from a workout). */
export const shareRoutineSheet = (routine: Routine) =>
  openSolidSheet((close) => <ShareRoutine routine={routine} close={close} />)
