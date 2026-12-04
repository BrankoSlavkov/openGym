/** @jsxImportSource @solidjs/web */
// The intake's disclosure (migration-plan.md, C6; was Consent in CoachIntake.tsx): what leaves,
// where to, who pays. Rendered from the same category list the payload is built from, so the promise
// on screen cannot drift from what actually goes. The categories the server names replace the
// built-in list when its answer lands.
import { createMemo, createSignal, For, onSettled } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { CATEGORY_TEXT } from '../../lib/coach.ts'
import { sx } from '../../solid/sx.ts'
import { ob } from '../../coach.styles.ts'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import OptionalRows from '../../components/coach-sees/OptionalRows.solid.tsx'
import { styles as x } from '../CoachIntake.styles.ts'
import { whoLine, type DisclosureInfo } from './intake-model.ts'
import { readDisclosure } from './plan-request.ts'

interface ConsentProps {
  onAgree: (info: DisclosureInfo | null) => void
  onDecline: () => void
}

export default function Consent(props: ConsentProps) {
  const config = useStore.select((s) => s.config)
  const [info, setInfo] = createSignal<DisclosureInfo | null>(null)
  onSettled(() => {
    let gone = false
    readDisclosure()
      .then((d) => {
        if (!gone) setInfo(d)
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  })
  const rows = createMemo(() =>
    (info()?.categories || Object.keys(CATEGORY_TEXT)).map((k) => CATEGORY_TEXT[k]?.() || [k, '']),
  )
  return (
    <>
      <div {...sx('ob-eyebrow', ob.eyebrow)}>Before we start</div>
      <h1 {...sx(null, x.h)}>Meet the Coach</h1>
      <p {...sx(null, x.p)}>
        It designs your plan from a few answers and adjusts it from what you actually log. It never changes anything
        without your say-so, and you can undo every change.
      </p>
      <div {...sx('ob-sub', x.sub)} style={{ 'margin-top': '0px' }}>
        What it reads
      </div>
      <div {...sx(null, ob.consent)}>
        <For each={rows()}>
          {(r) => (
            <div {...sx('ob-consent-row', ob.consentRow)}>
              <Icon name="check" {...sx(null, ob.consentIcon)} />
              <div>
                <b {...sx(null, ob.consentTitle)}>{r[0]}</b>
                <span {...sx(null, ob.consentText)}>{r[1]}</span>
              </div>
            </div>
          )}
        </For>
      </div>
      <div {...sx('ob-sub', x.sub)}>You decide</div>
      <div {...sx(null, ob.consent)}>
        <OptionalRows />
      </div>
      <div {...sx(null, ob.fine)}>
        <div>{whoLine(info(), config())}</div>
        <div>
          Your name, your sign-in details and everything else about your account stay here. Other people’s data is never
          included.
        </div>
        <div style={{ color: 'var(--yellow)' }}>
          The Coach is not a doctor or a physiotherapist. If something hurts, ask a professional.
        </div>
      </div>
      <div {...sx('ob-foot', x.foot)} style={{ 'flex-direction': 'column' }}>
        <Button {...sx(null, x.footBtn)} variant="primary" onClick={() => props.onAgree(info())}>
          I understand, let’s go
        </Button>
        <Button {...sx(null, x.footBtn)} onClick={() => props.onDecline()}>
          Not now
        </Button>
      </div>
    </>
  )
}
