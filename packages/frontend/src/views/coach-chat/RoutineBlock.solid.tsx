/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { exLine } from '../../lib/history.ts'
import { exName, type BundleRoutine } from '../../lib/coach.ts'
import { glyphOf } from '../../lib/glyphs.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'
import { typed, slotCfgOf, strOf } from './proposal-data.ts'

export default function RoutineBlock(props: { r: BundleRoutine; unit: string; speedUnit: string }) {
  const count = () => props.r.ex.length
  return (
    <div {...sx(null, pcard.rt)}>
      <div {...sx('pcard-rt-h', pcard.rtHead)}>
        <b {...sx(null, pcard.rtName)}>
          <Icon name={glyphOf(props.r.emoji)} />
          {props.r.name}
        </b>
        <span {...sx(null, pcard.rtCount)}>{count() === 1 ? `${count()} exercise` : `${count()} exercises`}</span>
      </div>
      <Show when={props.r.why}>{(why) => <div {...sx(null, pcard.why)}>{why()}</div>}</Show>
      <For each={props.r.ex} keyed={false}>
        {(e) => {
          const line = createMemo(() => exLine(slotCfgOf(e()), props.unit, props.speedUnit))
          const backups = createMemo(() => {
            const subs = e().subs
            return Array.isArray(subs) && subs.length
              ? `Backups: ${subs.map((id) => exName(typeof id === 'string' ? id : null)).join(', ')}`
              : ''
          })
          return (
            <div {...sx(null, pcard.ex)}>
              <div {...sx(null, pcard.exRow)}>
                <span {...sx(null, pcard.exName, !!typed(e().id) && pcard.ownName)}>{exName(e().id)}</span>
                <span {...sx(null, pcard.exLoad)}>{line()}</span>
              </div>
              <Show when={e().why}>
                <div {...sx(null, pcard.exWhy)}>{strOf(e().why)}</div>
              </Show>
              {/* What the routine keeps (#1003): the cue shown under the exercise in every workout, and
              the backups a swap offers first. */}
              <Show when={e().note}>
                <div {...sx(null, pcard.exExtra)}>
                  <Icon name="info" {...sx(null, pcard.exExtraIcon)} />
                  {strOf(e().note)}
                </div>
              </Show>
              <Show when={backups()}>
                {(text) => (
                  <div {...sx(null, pcard.exExtra)}>
                    <Icon name="swap" {...sx(null, pcard.exExtraIcon)} />
                    {text()}
                  </div>
                )}
              </Show>
            </div>
          )
        }}
      </For>
    </div>
  )
}
