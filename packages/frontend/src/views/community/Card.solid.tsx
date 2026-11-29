/** @jsxImportSource @solidjs/web */
import { createMemo, Match, Show, Switch } from 'solid-js'
import * as stylex from '@stylexjs/stylex'
import type { SharedItem } from '../../generated/models/index.ts'
import { useStore } from '../../store/useStore.ts'
import { cardLine, hasCopy, newerThanCopy } from '../../lib/shared-items.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x, statusStyle } from '../Community.styles.ts'
import { knownExercise, metaOf, payloadOf, statusWords } from './community-model.ts'
import Preview from './Preview.solid.tsx'
import Byline from './Byline.solid.tsx'
import TakeButton from './TakeButton.solid.tsx'

function tipLine(item: SharedItem) {
  const p = payloadOf(item)
  const ex = knownExercise(p.exId)
  return ex ? exerciseNameFor(ex) : p.exName || ''
}

export default function Card(props: { item: SharedItem; onOpen: () => void; onChanged: () => void }) {
  const S = useStore.select((s) => s.S)
  const taken = createMemo(() => hasCopy(S(), props.item))
  const newer = createMemo(() => newerThanCopy(S(), props.item))
  const line = createMemo(() => (props.item.type === 'tip' ? tipLine(props.item) : cardLine(props.item)))
  return (
    <div {...sx('com-card tap-host', x.card)}>
      <Preview item={props.item} />
      <button
        type="button"
        {...sx('tap-main', x.main, stylex.defaultMarker())}
        aria-haspopup="dialog"
        onClick={() => props.onOpen()}
      >
        <span {...sx(null, x.title)}>{props.item.title}</span>
        <Show when={line()}>
          <span {...sx(null, x.line, (props.item.type === 'exercise' || props.item.type === 'tip') && x.capitalize)}>
            {line()}
          </span>
        </Show>
        <Byline item={props.item} />
      </button>
      <div {...sx(null, x.side)}>
        <Switch>
          <Match when={props.item.mine && props.item.status !== 'live'}>
            <span {...sx('tag', x.status, statusStyle(props.item.status ?? ''))}>
              {statusWords(props.item.status) || props.item.status}
            </span>
          </Match>
          <Match when={props.item.mine}>
            <span class="tag acc">Yours</span>
          </Match>
          <Match when={newer()}>
            <span class="tag acc">New version</span>
          </Match>
          <Match when={taken()}>
            <span class="tag">
              <Icon name="check" /> In yours
            </span>
          </Match>
          <Match when={metaOf(props.item.type)?.take && props.item.type !== 'tip'}>
            <TakeButton item={props.item} onDone={() => props.onChanged()} compact />
          </Match>
        </Switch>
        <Show when={(props.item.stats?.imports ?? 0) > 0}>
          <span {...sx('small dim', x.count)} aria-label={`Taken ${props.item.stats?.imports} times`}>
            {`${props.item.stats?.imports}× taken`}
          </span>
        </Show>
      </div>
    </div>
  )
}
