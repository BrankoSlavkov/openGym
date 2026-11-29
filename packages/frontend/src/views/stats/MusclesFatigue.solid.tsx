/** @jsxImportSource @solidjs/web */
// The Muscles card's Fatigue view: how recently each muscle was trained, and when it is ready again.
import { createMemo, For, Show } from 'solid-js'
import { componentStyles, styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import BodyMap from '../../components/BodyMap.solid.tsx'
import { activityStimuli } from '../../lib/activities.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { fatigueOf } from '../../lib/recovery.ts'
import {
  fatigueRecoveryMs,
  fmtRecoveryIn,
  fmtRecoveryShort,
  fmtReadyAt,
  recoveryEtas,
} from '../../lib/recovery-view.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { FATIGUE_LEVELS, fatigueLabel } from './muscles.ts'
import { profileBodyweightKg } from './shared.ts'
import type { MusclePicks } from './create-muscle-picks.solid.ts'

function FatigueLegend() {
  return (
    <div class="hm-legend hm-fatigue" aria-label="Fatigue">
      <span>Fatigued</span>
      <div class="hm-c l4" />
      <span>Recovering</span>
      <div class="hm-c l2" />
      <span>Ready</span>
      <div class="hm-c l0" />
    </div>
  )
}

/* The three map bands as one zone bar: a marker at the selected muscle's value with the
   percentage above it, the 0–100% endpoints below, and each band's name under its own
   zone. Zones are the legend's own ramp (grey ready, yellow recovering, red fatigued) and
   their boundaries match fatigueStateOf, so the bar and the map shade never disagree. */
function FatigueBar(props: { value: number }) {
  const pct = () => Math.round(Math.min(1, Math.max(0, props.value)) * 100)
  return (
    <>
      <div class="fbarwrap">
        <div
          {...sx('fbar', componentStyles.fbar)}
          role="img"
          aria-label={`Fatigue: ${pct()}% · ${fatigueLabel(props.value)}`}
        >
          <span class="zone ready" />
          <span class="zone recovering" />
          <span class="zone fatigued" />
        </div>
        <span class="knob" style={{ 'inset-inline-start': `clamp(0px, calc(${pct()}% - 1.5px), calc(100% - 3px))` }} />
        <span class="fval" style={{ 'inset-inline-start': `clamp(16px, ${pct()}%, calc(100% - 16px))` }}>
          {pct()}%
        </span>
      </div>
      <div {...sx('fends', styles.fends)}>
        <span>0%</span>
        <span>100%</span>
      </div>
      <div {...sx('fzones', componentStyles.fzones)}>
        <span class="z ready">Ready</span>
        <span class="z recovering">Recovering</span>
        <span class="z fatigued">Fatigued</span>
      </div>
    </>
  )
}

/** `S`: the profile the fatigue is worked out from (STATS_FIELDS.recovery), so not its body map. */
export default function MusclesFatigue(props: {
  S: ProfileState
  body: ProfileState['body']
  now: number
  picks: MusclePicks
}) {
  // Runs and matches (lib/activities.ts) load the muscles they use, next to the workouts.
  const fatigue = createMemo(() =>
    fatigueOf(props.S.workouts, props.now, {
      bodyweightKg: profileBodyweightKg(props.S),
      unit: props.S.unit,
      activities: activityStimuli(props.S, props.now),
    }),
  )
  const etas = createMemo(() => recoveryEtas(fatigue(), props.now))
  const recoveryOf = (m: string) => fatigueRecoveryMs(fatigue()[m] || 0, m)
  return (
    <>
      <BodyMap
        class="tappable hm-fatigue"
        load={fatigue()}
        thresholds={FATIGUE_LEVELS}
        body={props.body}
        selected={props.picks.sel()}
        onMuscle={props.picks.toggleSel}
      />
      <FatigueLegend />
      <div class="muted small" style={{ 'margin-top': '10px' }}>
        Fatigue shows how recently each muscle was trained. High means rest.
      </div>
      {/* Recovery in hours (gm-live 1.4.5): when each tired muscle is ready again, from the same
          half-life model, assuming you rest it. Soonest first; a tap shows it on the map. */}
      <Show when={etas().length > 0}>
        <div {...sx('rec-etas', styles.recEtas)} data-recovery-etas="true">
          <div {...sx('rec-etas-h', styles.recEtasH)}>Ready again</div>
          <For each={etas()} keyed={(e) => e.slug}>
            {(e) => (
              <button
                type="button"
                class={'rec-eta' + (props.picks.sel() === e().slug ? ' on' : '')}
                data-eta={e().slug}
                aria-pressed={props.picks.sel() === e().slug ? 'true' : 'false'}
                aria-label={`${MUSCLE_NAME[e().slug]} ready in ${fmtRecoveryShort(e().ms)} (${fmtReadyAt(e().at, props.now)})`}
                onClick={() => props.picks.toggleSel(e().slug)}
              >
                <span class={'rec-dot ' + e().state} aria-hidden="true" />
                <span class="rec-n">{MUSCLE_NAME[e().slug]}</span>
                <span class="rec-t">{fmtRecoveryShort(e().ms)}</span>
                <span class="rec-at">{fmtReadyAt(e().at, props.now)}</span>
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.picks.sel()}>
        {(m) => (
          <div
            class="fdetail"
            style={{ 'border-top': 'var(--hair) solid var(--sep)', 'margin-top': '4px', 'padding-top': '10px' }}
          >
            <div {...sx('fname', styles.fname)}>
              <b>{MUSCLE_NAME[m()]}</b>
            </div>
            <FatigueBar value={fatigue()[m()] || 0} />
            <Show when={recoveryOf(m()).toRecoveringMs != null}>
              <div class="small dim" style={{ 'margin-top': '6px' }}>
                {`Recovering ${fmtRecoveryIn(recoveryOf(m()).toRecoveringMs ?? 0)}`}
              </div>
            </Show>
            <Show when={recoveryOf(m()).toReadyMs != null}>
              <div class="small dim">
                {`Ready ${fmtRecoveryIn(recoveryOf(m()).toReadyMs ?? 0)} (${fmtReadyAt(props.now + (recoveryOf(m()).toReadyMs ?? 0), props.now)})`}
              </div>
            </Show>
          </div>
        )}
      </Show>
    </>
  )
}
