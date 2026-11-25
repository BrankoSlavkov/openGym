import { changeTitle, changeValues, changeMeaning } from '../../lib/coach.ts'
import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'
import type { ReviewChange } from '../../lib/coach.ts'
import type { ReactNode } from 'react'
import type { ProfileState } from '../../store/useStore.ts'

interface ChangeRowProps {
  c: ReviewChange
  S: ProfileState
  stale: boolean
  badge?: ReactNode
  children?: ReactNode
}

export default function ChangeRow({ c, S, stale, badge, children }: ChangeRowProps) {
  const vals = changeValues(c, S)
  return (
    <div {...sx('pcard-chg', pcard.chg, stale && pcard.chgStale)}>
      <div {...sx(null, pcard.chgBody)}>
        <div {...sx(null, pcard.chgTitle, c.status === 'rejected' && pcard.chgTitleDeclined)}>
          {changeTitle(c, S)}
          {c.routineName ? (
            <span className="dim" style={{ fontWeight: 400 }}>
              {' '}
              · {c.routineName}
            </span>
          ) : null}
        </div>
        {vals && (
          <div {...sx(null, pcard.chgValues)}>
            <span className="tag">{vals.before}</span>
            <Icon name="chevronRight" style={{ fontSize: 'var(--fs-caption)', color: 'var(--label-3)' }} />
            <span className="tag acc">{vals.after}</span>
          </div>
        )}
        <div {...sx(null, pcard.chgWhy)}>{c.why}</div>
        {/* What the change means at the gym, in the app's own words (lib/coach.js changeMeaning). */}
        {changeMeaning(c) && <div {...sx('small dim', pcard.chgMeaning)}>{changeMeaning(c)}</div>}
        {stale && (
          <div {...sx(null, pcard.chgStaleNote)}>Doesn’t match your plan any more, so it can’t be applied.</div>
        )}
      </div>
      {badge}
      {children}
    </div>
  )
}
