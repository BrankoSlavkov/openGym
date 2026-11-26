/** @jsxImportSource @solidjs/web */
// The exercise config sheet's switches (issues #31/#32/#33, migration-plan.md B7): bodyweight, per
// side, bands, last set to failure, pyramid sets and the tempo. The band chips are still React (E).
import { Show } from 'solid-js'
import { fmtNum } from '../../../lib/format.ts'
import { sideReps } from '../../../lib/history.ts'
import { normalizeTempo, repSec } from '../../../lib/tempo.ts'
import { setBandsOf, toggleSetBand } from '../../../lib/bands.ts'
import { ReactIsland } from '../../../solid/ReactIsland.solid.tsx'
import Toggle from '../../ui/Switch.solid.tsx'
import { Row } from '../../ui/list.solid.tsx'
import { BandChips, tempoSheet } from '../shared/react-sheet-parts.ts'
import { withPerSide } from './config-draft.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'
import { togglePyramid } from './pyramid-draft.ts'

function perSideNote(m: ExConfigModel): string {
  const c = m.c()
  const sets = c.sets || 0
  if (m.mode() === 'time')
    return m.perSide()
      ? sets === 1
        ? `${sets} set becomes ${sets * 2}: one on each side, ${c.sec || 0}s held every time.`
        : `${sets} sets become ${sets * 2}: one on each side, ${c.sec || 0}s held every time.`
      : 'For side planks, single-arm holds and the like. Trains each side on its own.'
  return m.perSide()
    ? `You still log the total: ${c.reps || 0} is ${fmtNum(sideReps(c.reps))} per side.`
    : 'For lunges, single-arm rows and the like.'
}

export default function BodyRows(props: { m: ExConfigModel }) {
  const m = props.m
  const reps = () => m.mode() === 'reps'
  return (
    <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
      <Row
        icon="figureStrength"
        iconTint="var(--acc)"
        title="Bodyweight"
        subtitle={
          m.bw()
            ? m.mode() === 'time'
              ? 'No weight to enter. Just time the hold.'
              : 'No weight to enter. Just log the reps.'
            : 'Ask for a weight on every set.'
        }
      >
        <Toggle checked={m.bw()} onChange={(v) => m.setC((x) => ({ ...x, bodyweight: v, weight: v ? 0 : x.weight }))} />
      </Row>
      <Show when={m.mode() !== 'cardio' && m.mode() !== 'distance'}>
        <Row icon="sides" iconTint="var(--blue)" title="Per side" subtitle={perSideNote(m)}>
          <Toggle
            checked={m.perSide()}
            onChange={(v) => {
              const mode = m.mode()
              const st = m.st()
              m.setC((x) => withPerSide(x, v, mode, m.ex.id, m.routine, st))
            }}
          />
        </Row>
      </Show>
      {/* Resistance bands (Reddit): chips under every set, and the bands each set starts with. */}
      <Show when={reps()}>
        <Row
          icon="kettlebell"
          iconTint="var(--pink)"
          title="Log with bands"
          subtitle={
            m.bandsOn()
              ? 'Each set gets band chips. Pick the ones it starts with below.'
              : 'Pick the band colour per set, "15 × Red".'
          }
        >
          <Toggle checked={m.bandsOn()} onChange={m.setBandsOn} />
        </Row>
      </Show>
      <Show when={m.bandsOn() && !m.perSide()}>
        <div style={{ padding: '4px 12px 10px' }}>
          <ReactIsland
            component={BandChips}
            props={{
              className: 'plan',
              label: 'Bands every set starts with',
              value: setBandsOf({ bands: m.c().bands }),
              onToggle: (id: string) => m.setC((x) => ({ ...x, bands: toggleSetBand({ bands: x.bands }, id)?.bands })),
            }}
          />
        </div>
      </Show>
      {/* The last work set of every session is marked as taken to failure, like Greyskull's final
        AMRAP set (workout-model isFailureSet, history.ts applyFailurePlan). A pyramid already has its
        Max set for that. */}
      <Show when={!m.pyramid()}>
        <Row
          icon="gauge"
          iconTint="var(--purple)"
          title="Last set to failure"
          subtitle={
            m.c().lastToFailure
              ? 'The last set goes until nothing is left, and counts as all-out effort unless you rate it.'
              : 'Plan the final set as an all-out one.'
          }
        >
          <Toggle
            checked={m.c().lastToFailure === true}
            onChange={(v) => m.setC((x) => ({ ...x, lastToFailure: v || undefined }))}
          />
        </Row>
      </Show>
      <Show when={reps()}>
        <Row
          icon="steps"
          iconTint="var(--acc)"
          title="Pyramid sets"
          subtitle="A different rep target for each set, e.g. 12 · 8 · 6 · Max · 12."
        >
          <Toggle checked={m.pyramid()} onChange={(v) => m.setC((x) => togglePyramid(x, v))} />
        </Row>
      </Show>
      {/* Tempo (#572): seconds down, pause, up, squeeze, shown on the exercise in every workout
        with a guide that counts it. Written only when set, so a slot without keeps its shape. */}
      <Show when={reps()}>
        <Row
          icon="stopwatch"
          iconTint="var(--teal)"
          title="Tempo"
          subtitle={
            normalizeTempo(m.c().tempo)
              ? `${repSec(m.c().tempo)} s per rep, a guide in the workout counts it for you.`
              : 'Like 3-1-1-0: three seconds down, one at the bottom, one up.'
          }
          value={normalizeTempo(m.c().tempo) || 'None'}
          accessory="chevron"
          onClick={() =>
            tempoSheet({
              value: normalizeTempo(m.c().tempo),
              onDone: (v) => m.setC((x) => ({ ...x, tempo: v || undefined })),
            })
          }
        />
      </Show>
    </div>
  )
}
