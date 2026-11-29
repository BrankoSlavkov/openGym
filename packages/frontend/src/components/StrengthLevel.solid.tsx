/** @jsxImportSource @solidjs/web */
// Strength level per lift in Solid (migration-plan.md, D5a), beside StrengthLevel.tsx until Stats (D5b)
// is Solid: the block in an exercise's details and the Stats card. The words and rows are
// strength-level-core.ts, shared with the React one; the sheet is stats-sheets/AboutYouSheet.solid.tsx.
import { createMemo, createSignal, For, Show } from 'solid-js'
import { nameIn } from '../lib/a11y-name.ts'
import type { AppState } from '../lib/domain-types.ts'
import { LEVELS, sexOf } from '../lib/strength-level.ts'
import { sx } from '../solid/sx.ts'
import { useStore } from '../store/useStore.ts'
import Button from './Button.solid.tsx'
import { aboutYouSheet } from './sheets/solid-sheets-lazy.ts'
import { levelBlock, levelRows, LEVEL_ROWS } from './strength-level-core.ts'
import { componentStyles, styles } from './StrengthLevel.styles.ts'

/** Five steps, the reached ones filled. */
function LevelBar(props: { level: number }) {
  return (
    <div {...sx('slevel-bar', componentStyles.slevelBar)} aria-hidden="true">
      <For each={LEVELS}>{(_name, i) => <span class={i() <= props.level ? 'on' : ''} />}</For>
    </div>
  )
}

function SexHint(props: { S: AppState }) {
  return (
    <div class="small dim slevel-src">
      <Show
        when={sexOf(props.S)}
        fallback={
          <>
            Using the men’s table for now. Add your sex and year of birth for a fairer read.{' '}
            <button type="button" class="slevel-about" onClick={() => aboutYouSheet()}>
              About you
            </button>
          </>
        }
      >
        Against published strength standards, worked out on this device.
      </Show>
    </div>
  )
}

/** Exercise details: this lift's level, hidden when it has no standard, no estimate or no weigh-in. */
export function StrengthLevelBlock(props: { exId: string }) {
  const S = useStore.select((s) => s.S)
  const block = createMemo(() => levelBlock(S(), props.exId))
  return (
    <Show when={block()}>
      {(lv) => (
        <div class="slevel" data-strength-level="true">
          <h4 class="sec">Strength level</h4>
          <div class="row between" style={{ 'align-items': 'baseline', gap: '8px' }}>
            <div {...sx('slevel-name', styles.slevelName)}>{lv().name}</div>
            <div class="small muted">{lv().ratio}</div>
          </div>
          <LevelBar level={lv().level} />
          <div class="small muted">{lv().next}</div>
          <SexHint S={S()} />
        </div>
      )}
    </Show>
  )
}

/** Stats: every graded lift with a level, strongest first, five of them until Show more. */
export function StrengthLevelsCard(props: { S: AppState }) {
  const [all, setAll] = createSignal(false)
  const rows = createMemo(() => levelRows(props.S))
  return (
    <Show when={rows().length > 0}>
      <div class="card" data-strength-levels="true">
        <div class="row between" style={{ 'margin-bottom': '6px' }}>
          <h2 style={{ margin: '0' }}>Strength levels</h2>
          <Button size="sm" icon="person" onClick={() => aboutYouSheet()}>
            About you
          </Button>
        </div>
        <For each={all() ? rows() : rows().slice(0, LEVEL_ROWS)} keyed={(lv) => lv.key}>
          {(lv) => (
            <div class="slevel-row" role="group" aria-label={lv().label}>
              <span {...sx('slevel-ex', styles.slevelEx)}>{lv().ex}</span>
              <span {...sx('slevel-meta', componentStyles.slevelMeta)} aria-hidden="true">
                <b>{lv().name}</b> · {lv().ratio}×
              </span>
            </div>
          )}
        </For>
        <Show when={rows().length > LEVEL_ROWS}>
          <Button
            class="sbar-more"
            trailingIcon={all() ? 'chevronUp' : 'chevronDown'}
            aria-expanded={all() ? 'true' : 'false'}
            aria-label={nameIn('Strength levels', all() ? 'Show less' : 'Show more')}
            onClick={() => setAll((v) => !v)}
          >
            {all() ? 'Show less' : 'Show more'}
          </Button>
        </Show>
        <SexHint S={props.S} />
      </div>
    </Show>
  )
}
