/** @jsxImportSource @solidjs/web */
/* "Want a 1-minute tour?" after the first setup, or "Finish the tour?" once after it was closed
   halfway. A small card in the middle; either answer is remembered (migration-plan.md, A6; was
   Question in Tour.tsx).
   The first one also asks how much app this profile wants (Settings → Modules, lib/modules.js):
   three presets, Everything chosen until another is tapped, so a new profile that skips straight
   on has every module, like an existing one. A tap applies it at once; both buttons keep it. */
import { For, onSettled, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { closeTour, markOffered, markResumeAsked, markTourDone, openTour } from '../../lib/tour.ts'
import { PRESETS, presetOf, applyPreset } from '../../lib/modules.ts'
import { presetCopy } from '../../lib/modules-copy.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Tour.styles.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import { createCardKeys } from './create-card-keys.solid.ts'

export default function TourQuestion(props: { kind: 'offer' | 'resume'; at?: string | null }) {
  let card: HTMLDivElement | undefined
  const resume = () => props.kind === 'resume'
  onSettled(() => {
    if (untrack(() => props.kind) === 'resume') markResumeAsked()
    else markOffered()
    card?.focus()
  })
  const no = () => {
    if (resume()) markTourDone()
    closeTour()
  }
  const yes = () => openTour({ kind: 'run', at: resume() ? (props.at ?? null) : null })
  createCardKeys(() => card, no)
  const preset = useStore.select((s) => presetOf(s.S))
  const pick = (id: string) => {
    if (id !== preset()) useStore.getState().update((s) => applyPreset(s, id))
  }
  return (
    <div {...sx('tour tour-ask', x.root)}>
      <div {...sx('tour-block', x.block, x.dim)} />
      <div
        {...sx('tour-card tour-center', x.card, x.center)}
        ref={(el) => (card = el)}
        tabindex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-t"
        aria-describedby="tour-b"
      >
        <Show when={!resume()}>
          <h2 id="tour-m" {...sx(null, x.h2)}>
            How much app do you want?
          </h2>
          <div {...sx(null, x.list, x.presets)} role="radiogroup" aria-labelledby="tour-m">
            <For each={PRESETS}>
              {(p) => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={preset() === p.id ? 'true' : 'false'}
                  {...sx('tour-tut', x.tut, x.pick, preset() === p.id && x.picked)}
                  data-preset={p.id}
                  onClick={() => pick(p.id)}
                >
                  <span {...sx(null, x.tutText)}>
                    <span {...sx('tour-tut-t', x.tutTitle)}>{presetCopy()[p.id][0]}</span>
                    <span {...sx(null, x.tutSub)}>{presetCopy()[p.id][1]}</span>
                  </span>
                  <Icon
                    name="check"
                    {...sx(null, x.tutIcon, x.pickCheck, preset() === p.id && x.pickCheckOn)}
                    aria-hidden="true"
                  />
                </button>
              )}
            </For>
          </div>
          <p {...sx(null, x.p, x.pickFoot)}>Change it anytime in Settings → Modules.</p>
        </Show>
        <h2 id="tour-t" {...sx(null, x.h2, !resume() && x.q2)}>
          {resume() ? 'Finish the tour?' : 'Want a 1-minute tour?'}
        </h2>
        <p id="tour-b" {...sx(null, x.p)}>
          {resume()
            ? 'You stopped halfway. Want to see the rest?'
            : 'We’ll point at the good bits on the real screens. Bail out anytime.'}
        </p>
        <div {...sx(null, x.acts)}>
          <Button {...sx(null, x.act)} onClick={no}>
            {resume() ? 'No thanks' : 'Skip'}
          </Button>
          <Button {...sx(null, x.act)} variant="primary" onClick={yes}>
            {resume() ? 'Continue' : 'Show me'}
          </Button>
        </div>
      </div>
    </div>
  )
}
