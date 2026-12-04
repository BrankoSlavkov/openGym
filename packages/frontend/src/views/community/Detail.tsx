/** @jsxImportSource @solidjs/web */
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import { exCount } from '../../lib/format.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { files, knownExercise, oneFile, payloadOf, summaryRoutines } from './community-model.ts'
import Pic from './Pic.solid.tsx'
import SharedVideo from './SharedVideo.solid.tsx'

export default function Detail(props: { item: SharedItem }) {
  const p = createMemo(() => payloadOf(props.item))
  const routines = createMemo(() => (p().bundle?.routines || summaryRoutines(props.item) || []).slice(0, 12))
  const media = createMemo(() => oneFile(p().media))
  const exercise = createMemo(() => knownExercise(p().exId))
  const kit = createMemo(() => (p().profile?.equipment || []).slice(0, 40))
  const gallery = createMemo(() => files(p().media))
  return (
    <Switch>
      <Match when={props.item.type === 'plan'}>
        <ul {...sx(null, x.detail)}>
          <For each={routines()}>
            {(r) => (
              <li {...sx(null, x.detailRow)}>
                <Icon name="calendar" {...sx(null, x.detailIcon)} />
                <span class="grow">{r.name || 'Routine'}</span>
                <span class="small dim">{exCount(Array.isArray(r.ex) ? r.ex.length : r.n || 0)}</span>
              </li>
            )}
          </For>
        </ul>
      </Match>
      <Match when={props.item.type === 'exercise'}>
        <Show when={media()?.kind === 'video' ? media() : null}>{(video) => <SharedVideo m={video()} />}</Show>
        <ul {...sx(null, x.detail)}>
          <Show when={p().ex?.bp}>
            <li {...sx(null, x.detailRow)}>
              <Icon name="figureStrength" {...sx(null, x.detailIcon)} />
              <span class="grow">Body part</span>
              <span class="capitalize">{p().ex?.bp}</span>
            </li>
          </Show>
          <Show when={p().ex?.eq}>
            <li {...sx(null, x.detailRow)}>
              <Icon name="kettlebell" {...sx(null, x.detailIcon)} />
              <span class="grow">Equipment</span>
              <span class="capitalize">{p().ex?.eq}</span>
            </li>
          </Show>
        </ul>
        <Show when={p().ex?.desc}>
          <p {...sx(null, x.desc)}>{p().ex?.desc}</p>
        </Show>
      </Match>
      <Match when={props.item.type === 'tip'}>
        <blockquote {...sx(null, x.quote)}>
          {p().text}
          <Show when={exercise()}>
            {(ex) => <cite {...sx(exerciseNameClass(ex()), x.cite)}>{exerciseNameFor(ex())}</cite>}
          </Show>
        </blockquote>
      </Match>
      <Match when={props.item.type === 'measures'}>
        <ul {...sx(null, x.detail)}>
          <For each={p().fields}>
            {(f) => (
              <li {...sx(null, x.detailRow)}>
                <Icon name="ruler" {...sx(null, x.detailIcon)} />
                <span class="grow">{f.name}</span>
                <span class="small dim">{f.unit === 'none' ? '' : f.unit}</span>
              </li>
            )}
          </For>
        </ul>
      </Match>
      <Match when={props.item.type === 'equipment' && kit().length}>
        <div class="chips wrap">
          <For each={kit()} keyed={false}>
            {(k) => <span {...sx('tag', x.capitalize)}>{k()}</span>}
          </For>
        </div>
      </Match>
      <Match when={props.item.type === 'photo' || props.item.type === 'progress' || props.item.type === 'formvideo'}>
        <div {...sx(null, x.gallery)}>
          <For each={gallery()}>
            {(m) =>
              m.kind === 'video' ? (
                <SharedVideo m={m} />
              ) : (
                <div {...sx(null, x.galPic)}>
                  <Pic hash={m.hash} size={m.size} />
                </div>
              )
            }
          </For>
        </div>
      </Match>
    </Switch>
  )
}
