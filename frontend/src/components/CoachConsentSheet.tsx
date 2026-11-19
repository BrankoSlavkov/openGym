// The question the Coach asks once per AI provider, right before your training would first go
// there (lib/coach-api.ts ensureAiConsent), and the list in the Coach settings that takes it back.
//
// The lines below say what the payload actually carries (api/coach/core/payload.ts build): one
// per DATA_CATEGORIES entry, plus what you type, which rides along as the review note or the
// refine text. Short on purpose; the intake's consent screen has the long version.
import { useEffect, useState } from 'react'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'
import { fmtDate, isoOf } from '../lib/format.ts'
import { DATA_CATEGORIES } from '../../../api/coach/core/categories.ts'
import { aiConsents, withdrawAi, onAiConsentChange, type ConsentTarget } from '../lib/coach-consent.ts'
import { emptyCoach } from '../lib/coach.ts'
import Icon from './Icon.tsx'
import { Button, Section, Row } from './ui.tsx'
import * as stylex from '@stylexjs/stylex'
import { sx } from '../lib/sx.ts'
import { ob } from '../coach.styles.ts'

const LINES: Record<string, () => string> = {
  plan: () => 'Your plan: routines, exercises, sets, reps and schedule',
  training: () => 'Your workouts: weights, reps, times, effort and session notes',
  bodyweight: () => 'Your body weight and goal weight',
  profile: () => 'Your answers to the Coach: goal, days, equipment, limits and injuries',
  prefs: () => 'Your unit and language',
}
const sharedLines = () => [
  ...DATA_CATEGORIES.map((k) => LINES[k]?.()).filter(Boolean),
  'Anything you type to the Coach',
]

/** Resolves true for "Allow", false for "Not now" and for a sheet closed any other way. */
export function askAiConsent(target: ConsentTarget) {
  return new Promise<boolean>((resolve) => {
    let done = false
    const finish = (v: boolean) => {
      if (!done) {
        done = true
        unsub && unsub()
        resolve(v)
      }
    }
    const ui = useUI.getState()
    const { id, close } = ui.openSheet(() => (
      <ConsentSheet
        target={target}
        onAnswer={(v) => {
          finish(v)
          close()
        }}
      />
    ))
    // Swiped away or closed from outside: that is a "not now", and the request must not hang.
    const unsub = useUI.subscribe?.((s) => {
      if (!s.sheets.some((x) => x.id === id)) finish(false)
    })
  })
}

function ConsentSheet({ target, onAnswer }: { target: ConsentTarget; onAnswer: (allowed: boolean) => void }) {
  const server = target.via === 'server'
  return (
    <div className="ai-consent">
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Your data, your call</div>
      <h3>{`Send your training to ${target.name}?`}</h3>
      <p className="muted" style={{ lineHeight: 1.5, margin: '6px 0 12px' }}>
        {server
          ? `To answer, the Coach sends this through your openGym server to ${target.name}, an AI service outside openGym that your server’s admin picked:`
          : `To answer, this device sends this straight to ${target.name}, an AI service outside openGym, with your API key:`}
      </p>
      <div {...stylex.props(ob.consent)}>
        {sharedLines().map((line) => (
          <div key={line} {...sx('ob-consent-row', ob.consentRow)}>
            <Icon name="check" {...stylex.props(ob.consentIcon)} />
            <div>
              <span {...stylex.props(ob.consentText)}>{line}</span>
            </div>
          </div>
        ))}
      </div>
      <div {...stylex.props(ob.fine)}>
        <div>
          {`Your name, email and sign-in stay put. ${target.name} handles the rest under its own privacy terms.`}
        </div>
        <div>Change your mind anytime under AI data sharing in the Coach menu.</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Button variant="primary" onClick={() => onAnswer(true)}>
          Allow
        </Button>
        <Button onClick={() => onAnswer(false)}>Not now</Button>
      </div>
    </div>
  )
}

/** The allowed providers on this device, each with a way to take it back. */
export function AiConsentSection() {
  type Consents = Awaited<ReturnType<typeof aiConsents>>
  const [list, setList] = useState<Consents | null>(null)
  const toast = useUI((s) => s.toast)
  useEffect(() => {
    const load = () =>
      aiConsents()
        .then(setList)
        .catch(() => setList([]))
    void load()
    return onAiConsentChange(load)
  }, [])
  const withdraw = async (c: Consents[number]) => {
    await withdrawAi(c.key)
    // Automatic reviews run on the server with nobody there to ask, so a "no" to the server's
    // provider switches them off too; turning them back on asks again (CoachChat CadenceSheet).
    const { S, update } = useStore.getState()
    const cadence = S?.coach?.cadence
    if (c.via === 'server' && cadence && cadence !== 'off')
      update((s) => {
        ;(s.coach = s.coach || emptyCoach()).cadence = 'off'
      })
    toast('Withdrawn. The Coach will ask before it sends anything again.')
  }
  if (!list) return null
  return (
    <Section
      title="AI data sharing"
      footer="Who the Coach may send your training to from this device. Withdraw it and the Coach asks again next time. A model on your own network never needs asking."
    >
      {!list.length && (
        <Row
          icon="lock"
          iconTint="var(--green)"
          title="Nothing allowed yet"
          subtitle="The Coach asks before anything leaves."
        />
      )}
      {list.map((c) => (
        <Row
          key={c.key}
          icon="shield"
          iconTint="var(--acc)"
          title={c.name}
          subtitle={
            (c.via === 'server' ? 'Through your server' : 'With your API key') +
            ' · ' +
            `Allowed ${fmtDate(isoOf(new Date(c.at)), false, true)}`
          }
        >
          <Button size="sm" onClick={() => withdraw(c)}>
            Withdraw
          </Button>
        </Row>
      ))}
    </Section>
  )
}
