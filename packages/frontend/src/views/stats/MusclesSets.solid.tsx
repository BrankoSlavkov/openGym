/** @jsxImportSource @solidjs/web */
// The Muscles card's Sets view: the map and one bar per muscle against its target range.
import { For, Show, untrack } from 'solid-js'
import { componentStyles, styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { nav } from '../../lib/nav.ts'
import BodyMap, { BodyMapLegend } from '../../components/BodyMap.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { ChartLegend } from '../../components/StatBars.solid.tsx'
import { muscleTargetsSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { Button } from '../../components/ui.solid.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { MusclePicks } from './create-muscle-picks.solid.ts'
import { createMuscleSets } from './create-muscle-sets.solid.ts'
import MuscleSetRow from './MuscleSetRow.solid.tsx'
import MusclesSetsControls from './MusclesSetsControls.solid.tsx'
import { MUSCLE_ROWS } from './muscles.ts'

// The exercises for a muscle (#553): the untrained chips, and an untrained muscle picked.
const openMuscle = (m: string) => nav('/muscles?m=' + encodeURIComponent(m), { state: { from: '/stats' } })
const RANGE_KEY = { key: 'r', mark: 'band', label: 'Target range' }
const PLAN_KEY = { key: 'p', mark: 'tick', label: 'Planned' }

export default function MusclesSets(props: { S: ProfileState; now: number; picks: MusclePicks }) {
  // The card's own state: the same object for as long as the card is there.
  const x = createMuscleSets(
    () => props.S,
    () => props.now,
    untrack(() => props.picks),
  )
  return (
    <div
      data-weekly-volume-comparison="true"
      data-mode={props.picks.mode()}
      data-week={x.weekly() && !x.planned() ? x.week() : undefined}
    >
      <MusclesSetsControls x={x} picks={props.picks} />
      <BodyMap
        class="tappable"
        load={x.load()}
        body={props.S.body}
        selected={props.picks.sel()}
        onMuscle={props.picks.toggleSel}
      />
      <BodyMapLegend />
      <Show
        when={!x.empty()}
        fallback={
          <div class="muted small">{x.planned() ? 'No muscle volume planned.' : 'No workouts in this period yet.'}</div>
        }
      >
        <div {...sx('sbar-list', componentStyles.sbarList)}>
          <For each={x.rows()} keyed={(r) => r.m}>
            {(r) => <MuscleSetRow row={r()} top={x.top()} on={props.picks.sel() === r().m} />}
          </For>
        </div>
        <Show when={x.find()}>
          {(m) => (
            <div {...sx('sbar-find', componentStyles.sbarFind)}>
              <button
                type="button"
                class="mchip mfind"
                data-find-exercises={m()}
                aria-label={`Exercises for ${MUSCLE_NAME[m()]}`}
                onClick={() => openMuscle(m())}
              >
                Exercises
                <Icon name="chevronRight" />
              </button>
            </div>
          )}
        </Show>
        <Show when={!props.picks.sel() && x.all().length > MUSCLE_ROWS}>
          <Button
            class="weekly-volume-toggle"
            trailingIcon={props.picks.more() ? 'chevronUp' : 'chevronDown'}
            aria-expanded={props.picks.more() ? 'true' : 'false'}
            aria-label={nameIn('Muscles', props.picks.more() ? 'Show less' : 'Show more')}
            onClick={() => props.picks.setMore((v) => !v)}
          >
            {props.picks.more() ? 'Show less' : 'Show more'}
          </Button>
        </Show>
        <div {...sx('mus-key', componentStyles.musKey)}>
          {/* The fill is the figure at the end of its row; the key names the two marks that
              are not written out: the range and the plan. */}
          <ChartLegend items={x.tickOn() ? [RANGE_KEY, PLAN_KEY] : [RANGE_KEY]} />
          <Button size="sm" variant="ghost" icon="slider" onClick={() => muscleTargetsSheet()}>
            Ranges
          </Button>
        </div>
      </Show>
      <Show when={x.missed().length > 0}>
        {/* Folded to one line with its count, the chips a tap away; a chip opens the exercises
            for that muscle (#553). A muscle on a row above is not repeated here. */}
        <button
          type="button"
          {...sx('mus-miss', componentStyles.musMiss)}
          aria-expanded={props.picks.missOpen() ? 'true' : 'false'}
          onClick={() => props.picks.setMissOpen((o) => !o)}
        >
          <span>{x.hardOnly() ? 'No hard sets in this period' : 'Not trained in this period'}</span>
          <span {...sx('mus-miss-n', styles.musMissN)}>{x.missed().length}</span>
          <Icon name={props.picks.missOpen() ? 'chevronUp' : 'chevronDown'} class="chev" />
        </button>
        <Show when={props.picks.missOpen()}>
          <div class="mchips">
            <For each={x.missed()}>
              {(m) => (
                <button
                  type="button"
                  class="mchip miss"
                  data-muscle={m}
                  aria-label={`Exercises for ${MUSCLE_NAME[m]}`}
                  onClick={() => openMuscle(m)}
                >
                  {MUSCLE_NAME[m]}
                </button>
              )}
            </For>
          </div>
        </Show>
      </Show>
    </div>
  )
}
