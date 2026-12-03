/** @jsxImportSource @solidjs/web */
// The top of one exercise block, in Solid (ExerciseHeader.tsx is the React one): its media, its name
// and ⋯, and what rides under it.
import { For, Show } from 'solid-js'
import { componentStyles } from '../Workout.styles.ts'
import AutoRunRow from '../../components/AutoRunButton.solid.tsx'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import Media from '../../components/Media.solid.tsx'
import WorkoutThumb from '../../components/WorkoutThumb.solid.tsx'
import { exerciseDetailSheet, exerciseNoteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import PlanLine from './PlanLine.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function ExerciseHeader(props: { ctx: BlockCtx }) {
  const c = () => props.ctx
  const expand = () => {
    const { dense, ex, update } = c()
    if (dense) exerciseDetailSheet(ex)
    else
      update((s) => {
        s.gifSize = 'full'
      })
  }
  const pairName = (label: string) => (c().several ? c().inEx(label) : undefined)
  return (
    <>
      {/* Animations set to Small: a thumbnail beside the name instead of a strip above it, so the
          first set is on screen without scrolling; a tap brings the full animation back. Drawn
          afresh for another exercise, as React's key={entry.id}. */}
      <Show when={!c().dense && !c().thumb}>
        <For each={[c().entry.id]}>
          {() => (
            <Media ex={c().ex} notes={c().entry.target?.note} compact={c().compact} minimizable sayAs={c().exSay} />
          )}
        </For>
      </Show>
      <div class="row between exhd" style={{ 'margin-bottom': '8px' }}>
        <Show when={c().thumb}>
          <WorkoutThumb ex={c().ex} dense={c().dense} sayAs={c().exSay} onExpand={expand} />
        </Show>
        <div
          style={{
            flex: '1',
            'min-width': '0',
            'font-size': c().compact || c().dense ? 'var(--fs-body)' : 'var(--fs-title3)',
            'font-weight': '600',
            'letter-spacing': '-.02em',
            'line-height': '1.2',
          }}
          class={exerciseNameClass(c().ex)}
        >
          {exerciseNameFor(c().ex)}
        </div>
        <div class="row" style={{ gap: '2px', flex: 'none' }}>
          <Show when={c().entry.note}>
            <button
              class="iconbtn"
              aria-label={c().inEx('Note')}
              title="Note"
              style={{ color: 'var(--acc-ink)' }}
              onClick={() => exerciseNoteSheet(c().entryIdx)}
            >
              <Icon name="note" />
            </button>
          </Show>
          <button class="iconbtn" aria-label={c().inEx('More')} title="More" onClick={() => c().openMore()}>
            <Icon name="more" />
          </button>
        </div>
      </div>
      {/* Kept out of progression: by hand for this session (the ⋯ menu, with its undo right here),
          or by a deload or rehab routine, which owns that choice and offers no undo. On in every
          view, compact included: it changes what the next session is built from. */}
      <Show when={c().entry.noProg === true}>
        <div {...sx('noprog', componentStyles.noprog)}>
          <Icon name="chartLineSlash" />
          <span>Not counted for progression</span>
          <Show when={c().onNoProg}>
            {(undo) => (
              <button type="button" class="chip" onClick={() => undo()(false)}>
                Undo
              </button>
            )}
          </Show>
        </div>
      </Show>
      {/* compact view keeps the plan line: it is what the rows are measured against */}
      <Show when={c().dense}>
        <AutoRunRow show={c().timed && !c().editing} target={c().entry.target}>
          <PlanLine ctx={c()} />
        </AutoRunRow>
      </Show>
      <Show when={c().wc.pairButtons && !c().compact && !c().dense && (c().onPairPrev || c().onPairNext)}>
        <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', 'margin-bottom': '8px' }}>
          <Show when={c().onPairPrev}>
            {(pair) => (
              <Button
                size="xs"
                variant="tinted"
                icon="link"
                title="Make superset with previous"
                aria-label={pairName('Make superset with previous')}
                onClick={() => pair()()}
              >
                Make superset with previous
              </Button>
            )}
          </Show>
          <Show when={c().onPairNext}>
            {(pair) => (
              <Button
                size="xs"
                variant="tinted"
                icon="link"
                title="Make superset with next"
                aria-label={pairName('Make superset with next')}
                onClick={() => pair()()}
              >
                Make superset with next
              </Button>
            )}
          </Show>
        </div>
      </Show>
    </>
  )
}
