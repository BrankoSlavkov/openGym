/** @jsxImportSource @solidjs/web */
// "AI data sharing" in the Coach menu, in Solid (migration-plan.md, C6; the React one in
// CoachConsentSheet.tsx stays for the React Coach menu until D6): the providers this device allowed,
// each with a way to take it back. What it says and does is coach-consent-core.ts.
import { createSignal, For, onSettled, Show } from 'solid-js'
import { aiConsents, onAiConsentChange } from '../lib/coach-consent.ts'
import { Button, Row, Section } from './ui.solid.ts'
import { consentLine, withdrawConsent, type AiConsent } from './coach-consent-core.ts'

/** The allowed providers on this device, each with a way to take it back. */
export default function AiConsentSection() {
  const [list, setList] = createSignal<AiConsent[] | null>(null)
  onSettled(() => {
    const load = () =>
      aiConsents()
        .then((l) => setList(l))
        .catch(() => setList([]))
    void load()
    return onAiConsentChange(load)
  })
  return (
    <Show when={list()}>
      {(l) => (
        <Section
          title="AI data sharing"
          footer="Who the Coach may send your training to from this device. Withdraw it and the Coach asks again next time. A model on your own network never needs asking."
        >
          <Show when={!l().length}>
            <Row
              icon="lock"
              iconTint="var(--green)"
              title="Nothing allowed yet"
              subtitle="The Coach asks before anything leaves."
            />
          </Show>
          <For each={l()}>
            {(c) => (
              <Row icon="shield" iconTint="var(--acc)" title={c.name} subtitle={consentLine(c)}>
                <Button size="sm" onClick={() => void withdrawConsent(c)}>
                  Withdraw
                </Button>
              </Row>
            )}
          </For>
        </Section>
      )}
    </Show>
  )
}
