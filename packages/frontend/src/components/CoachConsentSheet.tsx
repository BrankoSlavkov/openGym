// The list in the Coach settings that takes back the data-sharing yes (React, for the React Coach
// menu until D6). The question itself is Solid (CoachConsentSheet.solid.tsx, askAiConsent), and so is
// this list's twin (AiConsentSection.solid.tsx); what both say and do is coach-consent-core.ts.
import { useEffect, useState } from 'react'
import { aiConsents, onAiConsentChange } from '../lib/coach-consent.ts'
import { consentLine, withdrawConsent, type AiConsent } from './coach-consent-core.ts'
import { Button, Section, Row } from './ui.tsx'

/** The allowed providers on this device, each with a way to take it back. */
export function AiConsentSection() {
  const [list, setList] = useState<AiConsent[] | null>(null)
  useEffect(() => {
    const load = () =>
      aiConsents()
        .then(setList)
        .catch(() => setList([]))
    void load()
    return onAiConsentChange(load)
  }, [])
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
        <Row key={c.key} icon="shield" iconTint="var(--acc)" title={c.name} subtitle={consentLine(c)}>
          <Button size="sm" onClick={() => withdrawConsent(c)}>
            Withdraw
          </Button>
        </Row>
      ))}
    </Section>
  )
}
