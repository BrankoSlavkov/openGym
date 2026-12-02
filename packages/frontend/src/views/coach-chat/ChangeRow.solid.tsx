/** @jsxImportSource @solidjs/web */
import { createMemo, Show, type Element as SolidElement } from 'solid-js'
import type { ProfileState } from '../../store/useStore.ts'
import { changeTitle, changeValues, changeMeaning, type ReviewChange } from '../../lib/coach.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { pcard } from '../../coach.styles.ts'

interface ChangeRowProps {
  c: ReviewChange
  S: ProfileState
  stale: boolean
  badge?: SolidElement
  children?: SolidElement
}

const same = (a: { before: string; after: string } | null, b: { before: string; after: string } | null) =>
  a === b || (!!a && !!b && a.before === b.before && a.after === b.after)

export default function ChangeRow(props: ChangeRowProps) {
  const vals = createMemo(() => changeValues(props.c, props.S), { equals: same })
  const meaning = createMemo(() => changeMeaning(props.c))
  return (
    <div {...sx('pcard-chg', pcard.chg, props.stale && pcard.chgStale)}>
      <div {...sx(null, pcard.chgBody)}>
        <div {...sx(null, pcard.chgTitle, props.c.status === 'rejected' && pcard.chgTitleDeclined)}>
          {changeTitle(props.c, props.S)}
          <Show when={props.c.routineName}>
            {(name) => (
              <span class="dim" style={{ 'font-weight': '400' }}>
                {' '}
                · {name()}
              </span>
            )}
          </Show>
        </div>
        <Show when={vals()}>
          {(v) => (
            <div {...sx(null, pcard.chgValues)}>
              <span class="tag">{v().before}</span>
              <Icon name="chevronRight" style={{ 'font-size': 'var(--fs-caption)', color: 'var(--label-3)' }} />
              <span class="tag acc">{v().after}</span>
            </div>
          )}
        </Show>
        <div {...sx(null, pcard.chgWhy)}>{props.c.why}</div>
        {/* What the change means at the gym, in the app's own words (lib/coach.ts changeMeaning). */}
        <Show when={meaning()}>{(text) => <div {...sx('small dim', pcard.chgMeaning)}>{text()}</div>}</Show>
        <Show when={props.stale}>
          <div {...sx(null, pcard.chgStaleNote)}>Doesn’t match your plan any more, so it can’t be applied.</div>
        </Show>
      </div>
      {props.badge}
      {props.children}
    </div>
  )
}
