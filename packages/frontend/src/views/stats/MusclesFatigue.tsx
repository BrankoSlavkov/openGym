import { componentStyles, styles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import BodyMap from '../../components/BodyMap.tsx'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { fmtRecoveryIn, fmtRecoveryShort, fmtReadyAt } from '../../lib/recovery-view.ts'
import { FATIGUE_LEVELS, fatigueLabel } from './muscles.ts'
import type { recoveryEtas, fatigueRecoveryMs } from '../../lib/recovery-view.ts'
import type { ProfileState } from '../../store/useStore.ts'

function FatigueLegend() {
  return (
    <div className="hm-legend hm-fatigue" aria-label="Fatigue">
      <span>Fatigued</span>
      <div className="hm-c l4" />
      <span>Recovering</span>
      <div className="hm-c l2" />
      <span>Ready</span>
      <div className="hm-c l0" />
    </div>
  )
}

/* The three map bands as one zone bar: a marker at the selected muscle's value with the
   percentage above it, the 0–100% endpoints below, and each band's name under its own
   zone. Zones are the legend's own ramp (grey ready, yellow recovering, red fatigued) and
   their boundaries match fatigueStateOf, so the bar and the map shade never disagree. */
function FatigueBar({ value }: { value: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  const at = `clamp(0px, calc(${pct}% - 1.5px), calc(100% - 3px))`
  const atValue = `clamp(16px, ${pct}%, calc(100% - 16px))`
  return (
    <>
      <div className="fbarwrap">
        <div
          className={'fbar ' + stylex.props(componentStyles.fbar).className}
          role="img"
          aria-label={`${'Fatigue'}: ${pct}% · ${fatigueLabel(value)}`}
        >
          <span className="zone ready" />
          <span className="zone recovering" />
          <span className="zone fatigued" />
        </div>
        <span className="knob" style={{ insetInlineStart: at }} />
        <span className="fval" style={{ insetInlineStart: atValue }}>
          {pct}%
        </span>
      </div>
      <div className={'fends ' + stylex.props(styles.fends).className}>
        <span>0%</span>
        <span>100%</span>
      </div>
      <div className={'fzones ' + stylex.props(componentStyles.fzones).className}>
        <span className="z ready">Ready</span>
        <span className="z recovering">Recovering</span>
        <span className="z fatigued">Fatigued</span>
      </div>
    </>
  )
}

/** What the Muscles card hands its Fatigue view. */
interface MusclesFatigueProps {
  S: ProfileState
  fatigue: Record<string, number>
  etas: ReturnType<typeof recoveryEtas>
  sel: string | null
  toggleSel: (m: string) => void
  selFatigue: number
  selRecovery: ReturnType<typeof fatigueRecoveryMs>
  now: number
}

// The Muscles card's Fatigue view: how recently each muscle was trained, and when it is ready again.
export default function MusclesFatigue({
  S,
  fatigue,
  etas,
  sel,
  toggleSel,
  selFatigue,
  selRecovery,
  now,
}: MusclesFatigueProps) {
  return (
    <>
      <BodyMap
        className="tappable hm-fatigue"
        load={fatigue}
        thresholds={FATIGUE_LEVELS}
        body={S.body}
        selected={sel}
        onMuscle={toggleSel}
      />
      <FatigueLegend />
      <div className="muted small" style={{ marginTop: 10 }}>
        Fatigue shows how recently each muscle was trained. High means rest.
      </div>
      {/* Recovery in hours (gm-live 1.4.5): when each tired muscle is ready again, from the same
          half-life model, assuming you rest it. Soonest first; a tap shows it on the map. */}
      {etas.length > 0 && (
        <div className={'rec-etas ' + stylex.props(styles.recEtas).className} data-recovery-etas>
          <div className={'rec-etas-h ' + stylex.props(styles.recEtasH).className}>Ready again</div>
          {etas.map((e) => (
            <button
              type="button"
              key={e.slug}
              className={'rec-eta' + (sel === e.slug ? ' on' : '')}
              data-eta={e.slug}
              aria-pressed={sel === e.slug}
              aria-label={`${MUSCLE_NAME[e.slug]} ready in ${fmtRecoveryShort(e.ms)} (${fmtReadyAt(e.at, now)})`}
              onClick={() => toggleSel(e.slug)}
            >
              <span className={'rec-dot ' + e.state} aria-hidden="true" />
              <span className="rec-n">{MUSCLE_NAME[e.slug]}</span>
              <span className="rec-t">{fmtRecoveryShort(e.ms)}</span>
              <span className="rec-at">{fmtReadyAt(e.at, now)}</span>
            </button>
          ))}
        </div>
      )}
      {sel && (
        <div className="fdetail" style={{ borderTop: 'var(--hair) solid var(--sep)', marginTop: 4, paddingTop: 10 }}>
          <div className={'fname ' + stylex.props(styles.fname).className}>
            <b>{MUSCLE_NAME[sel]}</b>
          </div>
          <FatigueBar value={selFatigue} />
          {selRecovery.toRecoveringMs != null && (
            <div className="small dim" style={{ marginTop: 6 }}>
              {`Recovering ${fmtRecoveryIn(selRecovery.toRecoveringMs)}`}
            </div>
          )}
          {selRecovery.toReadyMs != null && (
            <div className="small dim">
              {`Ready ${fmtRecoveryIn(selRecovery.toReadyMs)}`} ({fmtReadyAt(now + selRecovery.toReadyMs, now)})
            </div>
          )}
        </div>
      )}
    </>
  )
}
