/** @jsxImportSource @solidjs/web */
// The question the Coach asks once per AI provider, right before your training would first go
// there (lib/coach-api.ts ensureAiConsent, data/coach.solid.ts coachJob), in Solid (migration-plan.md,
// C6; was CoachConsentSheet.tsx). The lines it lists are coach-consent-core.ts; the list in the
// Coach settings that takes the yes back is AiConsentSection (React and Solid).
import { For } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import type { ConsentTarget } from '../lib/coach-consent.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sx } from '../solid/sx.ts'
import { ob } from '../coach.styles.ts'
import Icon from './Icon.solid.tsx'
import Button from './Button.solid.tsx'
import { sharedLines } from './coach-consent-core.ts'

/** Resolves true for "Allow", false for "Not now" and for a sheet closed any other way. */
export function askAiConsent(target: ConsentTarget) {
  return new Promise<boolean>((resolve) => {
    let done = false
    let unsub: (() => void) | undefined
    const finish = (v: boolean) => {
      if (done) return
      done = true
      unsub?.()
      resolve(v)
    }
    const { id, close } = openSolidSheet(() => (
      <ConsentSheet
        target={target}
        onAnswer={(v) => {
          finish(v)
          close()
        }}
      />
    ))
    // Swiped away or closed from outside: that is a "not now", and the request must not hang.
    unsub = useUI.subscribe?.((s) => {
      if (!s.sheets.some((x) => x.id === id)) finish(false)
    })
  })
}

function ConsentSheet(props: { target: ConsentTarget; onAnswer: (allowed: boolean) => void }) {
  const name = () => props.target.name
  return (
    <div class="ai-consent">
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Your data, your call</div>
      <h3>{`Send your training to ${name()}?`}</h3>
      <p class="muted" style={{ 'line-height': '1.5', margin: '6px 0 12px' }}>
        {props.target.via === 'server'
          ? `To answer, the Coach sends this through your RepLedger server to ${name()}, an AI service outside RepLedger that your server’s admin picked:`
          : `To answer, this device sends this straight to ${name()}, an AI service outside RepLedger, with your API key:`}
      </p>
      <div {...sx(null, ob.consent)}>
        <For each={sharedLines()}>
          {(line) => (
            <div {...sx('ob-consent-row', ob.consentRow)}>
              <Icon name="check" {...sx(null, ob.consentIcon)} />
              <div>
                <span {...sx(null, ob.consentText)}>{line}</span>
              </div>
            </div>
          )}
        </For>
      </div>
      <div {...sx(null, ob.fine)}>
        <div>{`Your name, email and sign-in stay put. ${name()} handles the rest under its own privacy terms.`}</div>
        <div>Change your mind anytime under AI data sharing in the Coach menu.</div>
      </div>
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
        <Button variant="primary" onClick={() => props.onAnswer(true)}>
          Allow
        </Button>
        <Button onClick={() => props.onAnswer(false)}>Not now</Button>
      </div>
    </div>
  )
}
