/** @jsxImportSource @solidjs/web */
import { createSignal, For, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { componentStyles, styles } from './Challenges.styles.ts'
import type { WeightUnit } from '../lib/domain-types.ts'
import type { ChallengeProgress } from '../lib/challenges.ts'
import { challengeTitle, challengeCount } from '../lib/challenge-copy.ts'
import { EXIDX } from '../lib/exercises.ts'
import { fmtDate, exerciseNameText } from '../lib/format.ts'
import Icon from './Icon.solid.tsx'

// An exercise's name as the app shows it, else the one saved with the workout.
const exName = (id: string, saved: string | null) => (EXIDX[id] ? exerciseNameText(EXIDX[id]) : saved || id)

/** The month's three as rows with a bar each; a done one turns green with a check by its count.
    A challenge with a list behind it (the new exercises) opens to show what counted. */
interface ChallengeRowsProps {
  progress: ChallengeProgress[]
  unit?: WeightUnit
}

export function ChallengeRows(props: ChallengeRowsProps) {
  const [open, setOpen] = createSignal<string | null>(null)
  return (
    <div class={'ch-list ' + sx(null, styles.chList).class}>
      <For each={props.progress} keyed={(p) => p.id}>
        {(p) => {
          const title = () => challengeTitle(p(), props.unit)
          const list = () => p().items
          const shown = () => !!list() && open() === p().id
          const body = () => (
            <>
              <span class="ch-ic" aria-hidden="true">
                <Icon name={p().done ? 'checkCircle' : p().icon} />
              </span>
              <div class={'ch-body ' + sx(null, styles.chBody).class}>
                <div class={'ch-t ' + sx(null, styles.chT).class}>
                  <span class={'ch-name ' + sx(null, styles.chName).class}>{title()}</span>
                  <span class="ch-n pbar-n">
                    {p().done && <Icon name="check" class={'ch-ok ' + sx(null, styles.chOk).class} />}
                    {challengeCount(p(), props.unit)}
                    {list() && (
                      <Icon
                        name={shown() ? 'chevronUp' : 'chevronDown'}
                        class={'ch-chev ' + sx(null, styles.chChev).class}
                      />
                    )}
                  </span>
                </div>
                <div
                  class="pbar ch-bar"
                  role="progressbar"
                  aria-label={title()}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(p().pct * 100)}
                >
                  <i style={{ '--p': String(Math.min(1, Math.max(0, p().pct))) }} />
                </div>
              </div>
            </>
          )
          return (
            <Show
              when={list()}
              fallback={
                <div class={'ch-row' + (p().done ? ' done' : '')} data-challenge={p().id}>
                  {body()}
                </div>
              }
            >
              {(items) => (
                <div class="ch-item" data-challenge={p().id}>
                  <button
                    type="button"
                    class={'ch-row ch-open' + (p().done ? ' done' : '')}
                    aria-expanded={shown() ? 'true' : 'false'}
                    onClick={() => setOpen((o) => (o === p().id ? null : p().id))}
                  >
                    {body()}
                  </button>
                  {shown() &&
                    (items().length ? (
                      <ul class={'ch-items ' + sx(null, componentStyles.chItems).class}>
                        <For each={items()} keyed={(x) => x.id}>
                          {(x) => (
                            <li>
                              <span class={'ch-item-n ' + sx(null, styles.chItemN).class}>
                                {exName(x().id, x().name)}
                              </span>
                              <span class={'ch-item-d ' + sx(null, styles.chItemD).class}>{fmtDate(x().d)}</span>
                            </li>
                          )}
                        </For>
                      </ul>
                    ) : (
                      <p class="ch-items-none small muted">
                        None yet. Any exercise you log for the first time this month counts.
                      </p>
                    ))}
                </div>
              )}
            </Show>
          )
        }}
      </For>
    </div>
  )
}
