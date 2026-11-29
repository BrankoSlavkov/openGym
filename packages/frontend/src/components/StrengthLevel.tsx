// Strength level per lift (lib/strength-level.js): the block in an exercise's details, the Stats
// card, and the small "About you" sheet (sex and year of birth) the levels read.
import { componentStyles } from './StrengthLevel.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './StrengthLevel.styles.ts'
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { LEVELS, sexOf } from '../lib/strength-level.ts'
import type { AppState } from '../lib/domain-types.ts'
import { Button } from './ui.tsx'
import { aboutYouSheet } from './sheets/solid-sheets-lazy.ts'
import { levelBlock, levelRows, LEVEL_ROWS } from './strength-level-core.ts'

// The words and rows are strength-level-core.ts, shared with StrengthLevel.solid.tsx; the sheet is
// Solid (stats-sheets/AboutYouSheet.solid.tsx) (migration-plan.md, D5a).
export { aboutYouSheet }

/** Five steps, the reached ones filled. */
function LevelBar({ level }: { level: number }) {
  return (
    <div className={'slevel-bar ' + stylex.props(componentStyles.slevelBar).className} aria-hidden="true">
      {LEVELS.map((name, i) => (
        <span key={name} className={i <= level ? 'on' : ''} />
      ))}
    </div>
  )
}

function SexHint({ S }: { S: AppState }) {
  if (sexOf(S))
    return <div className="small dim slevel-src">Against published strength standards, worked out on this device.</div>
  return (
    <div className="small dim slevel-src">
      Using the men’s table for now. Add your sex and year of birth for a fairer read.{' '}
      <button type="button" className="slevel-about" onClick={aboutYouSheet}>
        About you
      </button>
    </div>
  )
}

/** Exercise details: this lift's level, hidden when it has no standard, no estimate or no weigh-in. */
interface StrengthLevelBlockProps {
  exId: string
}

export function StrengthLevelBlock({ exId }: StrengthLevelBlockProps) {
  const S = useStore((s) => s.S)
  const lv = levelBlock(S, exId)
  if (!lv) return null
  return (
    <div className="slevel" data-strength-level>
      <h4 className="sec">Strength level</h4>
      <div className="row between" style={{ alignItems: 'baseline', gap: 8 }}>
        <div className={'slevel-name ' + stylex.props(styles.slevelName).className}>{lv.name}</div>
        <div className="small muted">{lv.ratio}</div>
      </div>
      <LevelBar level={lv.level} />
      <div className="small muted">{lv.next}</div>
      <SexHint S={S} />
    </div>
  )
}

/** Stats: every graded lift with a level, strongest first, five of them until Show more. Hidden
 *  without one. One line a lift (stats redesign): the lift, then its level and the ratio; the five
 *  segmented steps under every lift made it the tallest list on the page and a fourth bar style. */
interface StrengthLevelsCardProps {
  S: AppState
}

export function StrengthLevelsCard({ S }: StrengthLevelsCardProps) {
  const [all, setAll] = useState(false)
  const rows = levelRows(S)
  if (!rows.length) return null
  const shown = all ? rows : rows.slice(0, LEVEL_ROWS)
  return (
    <div className="card" data-strength-levels>
      <div className="row between" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>Strength levels</h2>
        <Button size="sm" icon="person" onClick={aboutYouSheet}>
          About you
        </Button>
      </div>
      {shown.map((lv) => (
        <div key={lv.key} className="slevel-row" role="group" aria-label={lv.label}>
          <span className={'slevel-ex ' + stylex.props(styles.slevelEx).className}>{lv.ex}</span>
          <span className={'slevel-meta ' + stylex.props(componentStyles.slevelMeta).className} aria-hidden="true">
            <b>{lv.name}</b> · {lv.ratio}×
          </span>
        </div>
      ))}
      {rows.length > LEVEL_ROWS && (
        <Button
          className="sbar-more"
          trailingIcon={all ? 'chevronUp' : 'chevronDown'}
          aria-expanded={all}
          aria-label={nameIn('Strength levels', all ? 'Show less' : 'Show more')}
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Show less' : 'Show more'}
        </Button>
      )}
      <SexHint S={S} />
    </div>
  )
}
