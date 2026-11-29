/** @jsxImportSource @solidjs/web */
// The Muscles card's Sets view: what to count, over which stretch, and the line under them (the
// week with its arrows, or what the figures mean).
import { Match, Show, Switch } from 'solid-js'
import { componentStyles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Button, Segmented, MenuButton } from '../../components/ui.solid.ts'
import type { MusclePicks } from './create-muscle-picks.solid.ts'
import type { MuscleSets } from './create-muscle-sets.solid.ts'
import { PERIODS } from './muscle-sets-model.ts'

const MODES = [
  { value: 'done', label: 'Completed' },
  { value: 'planned', label: 'Planned' },
]

export default function MusclesSetsControls(props: { x: MuscleSets; picks: MusclePicks }) {
  const step = (by: number) => {
    props.picks.setWeekOffset((offset) => Math.min(0, offset + by))
    props.picks.reset()
  }
  return (
    <>
      {/* One line of controls: what to count, and over which stretch. */}
      <div {...sx('mus-ctl', componentStyles.musCtl)}>
        <Segmented
          class="seg-inline mus-mode"
          value={props.picks.mode()}
          onChange={(v) => {
            props.picks.setMode(v)
            props.picks.reset()
          }}
          options={MODES}
        />
        <Show when={!props.x.planned()}>
          <MenuButton
            title="Period"
            value={props.picks.win()}
            options={PERIODS}
            onChange={(v) => {
              props.picks.setWin(v)
              props.picks.setWeekOffset(0)
              props.picks.reset()
            }}
          />
        </Show>
      </div>
      <Switch
        fallback={
          <div class="mus-cap row between">
            <span class="small dim">{props.x.hardOnly() ? 'by hard sets' : 'Average sets a week'}</span>
            <Show when={props.x.rated()}>
              <Button
                size="sm"
                icon="gauge"
                aria-pressed={props.x.hardOnly() ? 'true' : 'false'}
                class={props.x.hardOnly() ? 'mus-hard on' : 'mus-hard'}
                onClick={() => {
                  props.picks.setHard((h) => !h)
                  props.picks.setSel(null)
                }}
              >
                {props.x.hardOnly() ? 'Hard' : 'All'}
              </Button>
            </Show>
          </div>
        }
      >
        <Match when={props.x.planned()}>
          <div class="mus-cap small dim">Planned sets per week, from your plan.</div>
        </Match>
        <Match when={props.x.weekly()}>
          <div {...sx('mus-week', componentStyles.musWeek)}>
            <button class="iconbtn sm" aria-label="Previous week" onClick={() => step(-1)}>
              <Icon name="chevronLeft" />
            </button>
            <span class="small">{`Week of ${fmtDate(props.x.week())}`}</span>
            <button
              class="iconbtn sm"
              aria-label="Next week"
              disabled={props.picks.weekOffset() === 0}
              onClick={() => step(1)}
            >
              <Icon name="chevronRight" />
            </button>
          </div>
        </Match>
      </Switch>
    </>
  )
}
