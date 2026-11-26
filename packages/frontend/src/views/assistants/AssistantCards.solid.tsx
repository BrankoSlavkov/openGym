/** @jsxImportSource @solidjs/web */
// "Pick your assistant" (migration-plan.md, C6; was inline in Assistants.tsx): Claude, ChatGPT and
// Gemini as three cards, the picked one outlined, each saying "Connected" once it has called.
import { For, Match, Switch as Branch } from 'solid-js'
import type { ApiToken } from '../../generated/models/index.ts'
import { ASSISTANTS, connectionOf } from '../../lib/assistants.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Section } from '../../components/ui.solid.ts'
import { x } from './assistants.styles.ts'

interface CardsProps {
  tokens: ApiToken[] | null
  pick: string | null
  onPick: (id: string) => void
}

export default function AssistantCards(props: CardsProps) {
  return (
    <Section title="Pick your assistant">
      <div {...sx(null, x.cards)} role="list">
        <For each={ASSISTANTS}>
          {(a) => {
            const on = () => props.pick === a.id
            const used = () => !!(props.tokens && connectionOf(props.tokens, a.id)?.used)
            return (
              <button
                type="button"
                role="listitem"
                {...sx('as-card', x.card, on() && x.cardOn)}
                aria-pressed={on() ? 'true' : 'false'}
                onClick={() => props.onPick(a.id)}
              >
                <span {...sx(null, x.cardIcon)} style={{ color: a.tint }} aria-hidden="true">
                  <Icon name="chat" />
                </span>
                <span {...sx('as-card-t', x.cardTitle)}>{a.name}</span>
                <span {...sx(null, x.cardSub)}>
                  <Branch fallback="Connector">
                    <Match when={used()}>
                      <span {...sx('as-ok', x.ok)}>
                        <Icon name="checkCircle" /> Connected
                      </span>
                    </Match>
                    <Match when={a.limited}>Where available</Match>
                  </Branch>
                </span>
              </button>
            )
          }}
        </For>
      </div>
    </Section>
  )
}
