/** @jsxImportSource @solidjs/web */
// The questionnaire, in Solid (migration-plan.md, C6; was CoachIntake.tsx): the first thing the Coach
// asks, the moment somebody first opens it.
//
// One question per screen, big targets, as little copy as the question allows. Only goal and
// experience are required; everything after them makes the plan better without gating it, and
// someone who wants to just get training can skip through. The consent disclosure is the first
// screen of this flow rather than a separate card, because "what leaves the server" is the first
// thing to know, not a setting to find later.
//
// `?edit=1` reuses every screen as the profile editor: consent is skipped, answers are prefilled,
// and the last button saves instead of building. The rules are coach-intake/intake-model.ts, the
// requests coach-intake/plan-request.ts, the flow coach-intake/create-intake.solid.ts.
import { createEffect, For, Match, Show, Switch as Branch } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { isOn } from '../lib/modules.ts'
import { nav } from '../lib/nav.ts'
import { createCoachGate } from '../primitives/create-coach-gate.ts'
import { sx } from '../solid/sx.ts'
import Icon from '../components/Icon.solid.tsx'
import Button from '../components/Button.solid.tsx'
import { styles as x } from './CoachIntake.styles.ts'
import { EXPERIENCE, GOALS } from './coach-intake/intake-model.ts'
import { createIntake } from './coach-intake/create-intake.solid.ts'
import ChoiceStep from './coach-intake/ChoiceStep.solid.tsx'
import Consent from './coach-intake/Consent.solid.tsx'
import DaysStep from './coach-intake/DaysStep.solid.tsx'
import LengthStep from './coach-intake/LengthStep.solid.tsx'
import EquipmentStep from './coach-intake/EquipmentStep.solid.tsx'
import LimitsStep from './coach-intake/LimitsStep.solid.tsx'
import ExtrasStep from './coach-intake/ExtrasStep.solid.tsx'

export default function CoachIntake() {
  const gate = createCoachGate({
    config: useStore.select((s) => s.config),
    user: useStore.select((s) => s.user),
    ready: useStore.select((s) => s.ready),
    coachOn: useStore.select((s) => isOn(s.S, 'coach')),
    refreshConfig: () => useStore.getState().refreshConfig?.(),
  })
  createEffect(
    () => gate.known() && !gate.ok(),
    (away) => {
      if (away) nav('/home', { replace: true })
    },
  )
  const f = createIntake()
  return (
    <Show when={gate.ok()}>
      <div {...sx('narrow', x.page)}>
        <div {...sx(null, x.top)}>
          <button class="iconbtn" data-back={f.backTo()} onClick={() => f.back()} aria-label="Back">
            <Icon name="chevronLeft" />
          </button>
          <Show when={f.key() !== 'consent'}>
            <div {...sx(null, x.dots)}>
              <For each={f.dots}>
                {(_, i) => {
                  const on = () => i() === f.dotIndex()
                  const done = () => i() < f.dotIndex()
                  return (
                    <span
                      {...sx(['ob-dot', on() ? 'on' : done() && 'done'], x.dot, on() ? x.dotOn : done() && x.dotDone)}
                    />
                  )
                }}
              </For>
            </div>
          </Show>
          <Show when={f.optional() && !f.last()} fallback={<span {...sx(null, x.skipSpacer)} />}>
            <button {...sx('ob-skip', x.skip)} onClick={() => f.next()}>
              Skip
            </button>
          </Show>
        </div>

        <div {...sx(null, x.body)}>
          <Branch>
            <Match when={f.key() === 'consent'}>
              <Consent onAgree={(info) => f.agree(info)} onDecline={() => nav('/plan')} />
            </Match>
            <Match when={f.key() === 'goal'}>
              <ChoiceStep
                eyebrow="Your goal"
                title="What are you training for?"
                lead="The Coach builds the whole plan around this."
                choices={GOALS}
                value={f.p().goal}
                onPick={(v) => f.set({ goal: v })}
              />
            </Match>
            <Match when={f.key() === 'experience'}>
              <ChoiceStep
                eyebrow="Experience"
                title="Where are you starting from?"
                lead="Sets the pace of progression, and how much the Coach assumes you know."
                choices={EXPERIENCE}
                value={f.p().experience}
                onPick={(v) => f.set({ experience: v })}
              />
            </Match>
            <Match when={f.key() === 'days'}>
              <DaysStep p={f.p()} set={f.set} />
            </Match>
            <Match when={f.key() === 'length'}>
              <LengthStep p={f.p()} set={f.set} />
            </Match>
            <Match when={f.key() === 'equipment'}>
              <EquipmentStep p={f.p()} set={f.set} />
            </Match>
            <Match when={f.key() === 'limits'}>
              <LimitsStep p={f.p()} set={f.set} />
            </Match>
            <Match when={f.key() === 'extras'}>
              <ExtrasStep p={f.p()} set={f.set} />
            </Match>
          </Branch>
        </div>

        <Show when={f.key() !== 'consent'}>
          <div {...sx('ob-foot', x.foot)}>
            <Button
              {...sx(null, x.footBtn)}
              variant="primary"
              style={{ flex: '1' }}
              disabled={!f.canNext() || f.busy()}
              icon={f.last() ? 'sparkles' : undefined}
              onClick={() => f.next()}
            >
              {f.last() ? (f.editing() ? 'Save' : 'Build my plan') : 'Continue'}
            </Button>
          </div>
        </Show>
        <Show when={(f.key() === 'goal' || f.key() === 'experience') && !f.canNext()}>
          <div {...sx('ob-hint', x.hint)}>Pick one to continue.</div>
        </Show>
      </div>
    </Show>
  )
}
