/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../MyTrainer.styles.ts'
import { createMemo, For, Show, Switch as SolidSwitch, Match } from 'solid-js'
import { type InboxItem } from '../../components/trainer-types.ts'
import { fmtDate } from '../../lib/format.ts'
import { Button } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { changeLines } from '../../lib/trainer-core.ts'
import { noticeText } from '../../lib/trainer-notice-text.ts'

// What a trainer or gym sent: suggestions to take or leave, comments, notices, the private offer.
export function InboxCard(props: { item: InboxItem; unit: string; onAnswer: (item: InboxItem, yes: boolean) => void }) {
  const isComment = createMemo(() => props.item.kind === 'comment')
  const n = createMemo(() => noticeText(props.item.notice, props.item.names || []))
  const who = createMemo(() => props.item.from?.name || 'A former trainer')
  const when = createMemo(() => fmtDate(new Date(props.item.at).toISOString().slice(0, 10)))
  return (
    <SolidSwitch>
      <Match when={props.item.kind === 'suggest'}>
        <div class="tr-card tr-inbox">
          <div class="tr-inbox-h">
            <span class="tr-inbox-i" style={{ '--tint': 'var(--orange)' }}>
              <Icon name="lightbulb" />
            </span>
            <span>
              <b>{`${who()} suggests`}</b>
              <span class="tr-tile-s"> · {when()}</span>
            </span>
          </div>
          <ul class={sx('tr-inbox-l', styles.trInboxL).class}>
            <For each={changeLines(props.item.summary, props.unit)} keyed={false}>
              {(l) => <li>{l()}</li>}
            </For>
          </ul>
          <Show when={props.item.message}>
            <p class={sx('tr-quote', styles.trQuote).class}>{props.item.message}</p>
          </Show>
          <div class="tr-code-a">
            <Button size="sm" variant="primary" onClick={() => props.onAnswer(props.item, true)}>
              Take it
            </Button>
            <Button size="sm" variant="tinted" onClick={() => props.onAnswer(props.item, false)}>
              No thanks
            </Button>
          </div>
        </div>
      </Match>
      <Match when={props.item.kind === 'offer'}>
        <div class="tr-card tr-inbox">
          <div class="tr-inbox-h">
            <span class="tr-inbox-i" style={{ '--tint': 'var(--blue)' }}>
              <Icon name="personCircle" />
            </span>
            <span>
              <b>{`${props.item.names?.[0] || who()} left ${props.item.names?.[1] || ''}`}</b>
            </span>
          </div>
          <p class={sx('tr-inbox-p', styles.trInboxP).class}>
            {`Keep training together privately? Your sharing stays as it is, without the gym lead. Until ${fmtDate(new Date(props.item.expires ?? NaN).toISOString().slice(0, 10))}, then it ends by itself.`}
          </p>
          <div class="tr-code-a">
            <Button size="sm" variant="primary" onClick={() => props.onAnswer(props.item, true)}>
              Stay connected
            </Button>
            <Button size="sm" variant="tinted" onClick={() => props.onAnswer(props.item, false)}>
              End it
            </Button>
          </div>
        </div>
      </Match>
      <Match when={true}>
        <div class={'tr-card tr-inbox' + (props.item.seen ? '' : ' new')}>
          <div class="tr-inbox-h">
            <span class="tr-inbox-i" style={{ '--tint': isComment() ? 'var(--green)' : 'var(--indigo)' }}>
              <Icon name={isComment() ? 'chat' : 'bell'} />
            </span>
            <span>
              <b>
                {isComment()
                  ? props.item.workout || props.item.about
                    ? `${who()} on ${props.item.workout ? props.item.workout.name || 'Workout' : props.item.about}`
                    : who()
                  : n()?.title}
              </b>
              <span class="tr-tile-s"> · {when()}</span>
            </span>
            <button class="tr-x" onClick={() => props.onAnswer(props.item, false)} aria-label="Dismiss">
              <Icon name="xmark" />
            </button>
          </div>
          {isComment() ? (
            <p class={sx('tr-quote', styles.trQuote).class}>{props.item.text}</p>
          ) : (
            n()?.body && <p class={sx('tr-inbox-p', styles.trInboxP).class}>{n().body}</p>
          )}
        </div>
      </Match>
    </SolidSwitch>
  )
}
