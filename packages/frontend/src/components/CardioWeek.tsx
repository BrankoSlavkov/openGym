// Stats: the cardio of this week and the seven before it (D#84), with the weekly goals the profile
// set itself (1.4.5): any cardio or one activity (a run, a swim, the rower), in minutes, distance or
// sessions. The first goal is the big number and the bars; the others sit under it as small rows.
// 150 minutes is what the health advice usually names, and what a first goal starts at.
// What it shows is cardio-week-core.ts, shared with CardioWeek.solid.tsx (the sums and the goals are
// lib/cardio-goals.js); the sheet is Solid (stats-sheets/CardioGoalsSheet.solid.tsx) (D5a).
import * as stylex from '@stylexjs/stylex'
import { styles } from './CardioWeek.styles.ts'
import Icon from './Icon.tsx'
import type { AppState } from '../lib/domain-types.ts'
import { Button } from './ui.tsx'
import { cardioWeekModel } from './cardio-week-core.ts'
import { cardioGoalsSheet } from './sheets/solid-sheets-lazy.ts'

export default function CardioWeekCard({ S }: { S: AppState }) {
  const m = cardioWeekModel(S)
  if (!m) return null
  return (
    <div className="card cardio-week" data-cardio-week>
      <div className="row between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ margin: 0 }}>Cardio this week</h2>
          {m.kind && (
            <div className="small muted cardio-kind">
              <Icon name={m.kind.icon} />
              {m.kind.label}
            </div>
          )}
          <div className="cardio-num">{m.line}</div>
          {m.reached && <div className="small cardio-done">Goal reached. Your heart says thanks.</div>}
        </div>
        <Button size="sm" icon="target" onClick={cardioGoalsSheet}>
          {m.button}
        </Button>
      </div>
      {m.goal && (
        <div
          className="pbar"
          role="progressbar"
          aria-label="Cardio this week"
          aria-valuemin={0}
          aria-valuemax={m.goal.max}
          aria-valuenow={m.goal.now}
        >
          <i style={{ '--p': m.goal.p }} />
        </div>
      )}
      {m.rows.length > 0 && (
        <ul className="cardio-goals">
          {m.rows.map((g) => (
            <li key={g.key} className={'cardio-goal-row' + (g.met ? ' met' : '')} data-goal={g.key}>
              <Icon name={g.icon} />
              <span className="cg-name">{g.name}</span>
              <span className="cg-num">{g.text}</span>
              <span
                className="pbar"
                role="progressbar"
                aria-label={g.name}
                aria-valuemin={0}
                aria-valuemax={g.max}
                aria-valuenow={g.now}
              >
                <i style={{ '--p': g.p }} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className={'cardio-bars ' + stylex.props(styles.cardioBars).className} role="img" aria-label={m.barsLabel}>
        {m.goal && (
          <span
            className={'cardio-goal ' + stylex.props(styles.cardioGoal).className}
            style={{ '--g': m.goal.g }}
            aria-hidden="true"
          />
        )}
        {m.bars.map((b) => (
          <span key={b.key} className={b.cls} style={{ '--h': b.h }} aria-hidden="true" />
        ))}
      </div>
      <div className="row between small muted cardio-axis">
        <span>{m.from}</span>
        <span>This week</span>
      </div>
    </div>
  )
}
