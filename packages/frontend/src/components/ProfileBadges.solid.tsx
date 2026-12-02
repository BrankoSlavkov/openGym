/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { componentStyles, styles } from './Streak.styles.ts'
import { sx } from '../solid/sx.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { useStore } from '../store/useStore.ts'
import {
  levelOf,
  earnedBadges,
  pinnedIds,
  togglePin,
  PIN_MAX,
  type EarnedBadge,
  type StreakBadgesInfo,
} from '../lib/levels.ts'
import { Medal } from './Streak.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button } from './ui.solid.ts'
import { STATS_FIELDS } from '../views/stats/stats-fields.ts'
import { badgeName, profilePinnedBadges } from './streak-badges.ts'

const progressStyle = (value: number) => ({ '--p': String(Math.min(1, value)) })

/**
 * Your level (lib/levels.js): the number, the points into it and how many the next one needs, from
 * weeks trained, streak badges and finished challenges. Tap for where the points come from and to
 * pin badges to your profile.
 */
export function LevelBar(props: { info: StreakBadgesInfo }) {
  const S = useStore.select((s) => s.S)
  const levelS = createProfileView(S, ['workouts', 'weekStart', 'challenges', 'modules'])
  const level = createMemo(() => levelOf(levelS(), props.info))

  return (
    <Show when={level()}>
      {(lv) => {
        const line = () => `${lv().need} points to level ${lv().n + 1}`
        return (
          <button
            type="button"
            class={'level-bar ' + sx(null, componentStyles.levelBar).class}
            data-level={lv().n}
            onClick={() => profileBadgesSheet(props.info)}
            aria-haspopup="dialog"
            aria-label={`Level ${lv().n}` + '. ' + line()}
          >
            <span class={'level-n ' + sx(null, componentStyles.levelN).class} aria-hidden="true">
              <span class={'level-k ' + sx(null, styles.levelK).class}>Level</span>
              <b>{lv().n}</b>
            </span>
            <span class={'level-m ' + sx(null, styles.levelM).class}>
              <span class="pbar-t small">
                <span>{line()}</span>
              </span>
              <span class="pbar" aria-hidden="true">
                <i style={progressStyle(lv().pct)} />
              </span>
            </span>
            <Icon name="chevronRight" class="chev" />
          </button>
        )
      }}
    </Show>
  )
}

/** One earned badge as a medal with its name: a streak milestone or a challenge month. */
function BadgeMedal(props: { b: EarnedBadge }) {
  return (
    <Show when={props.b.kind === 'month' && props.b.gold} fallback={<Medal tier={props.b.tier} class="" />}>
      <span class="badge-crown " aria-hidden="true">
        <Icon name="crown" />
      </span>
    </Show>
  )
}

/** The badges pinned beside the profile picture. */
export function PinnedBadges(props: { class?: string }) {
  const profile = useStore.select((s) => s.S)
  const S = createProfileView(profile, ['profileBadges', 'challenges', ...STATS_FIELDS.streak], { daily: true })
  const badges = createMemo(() => profilePinnedBadges(S()))
  return (
    <Show when={badges().length}>
      <span
        class={'pinned-badges ' + (props.class ?? '')}
        role="img"
        aria-label={`Pinned badges: ${badges().map(badgeName).join(', ')}`}
      >
        <For each={badges()}>{(b) => <BadgeMedal b={b} />}</For>
      </span>
    </Show>
  )
}

/** Where the points come from, and up to three badges to pin to your profile. */
function ProfileBadgesSheet(props: { info?: StreakBadgesInfo | null; close: () => void }) {
  const S = useStore.select((s) => s.S)
  const levelS = createProfileView(S, ['workouts', 'weekStart', 'challenges', 'modules'])
  const update = useStore.getState().update
  const lv = createMemo(() => levelOf(levelS(), props.info))
  const badgeS = createProfileView(S, ['challenges'])
  const earned = createMemo(() => earnedBadges(badgeS(), props.info))
  const pinS = createProfileView(S, ['profileBadges'])
  const pins = createMemo(() => pinnedIds(pinS()))
  const flip = (id: string) =>
    update((s) => {
      s.profileBadges = togglePin(s, id)
      if (!s.profileBadges.length) delete s.profileBadges
    })
  return (
    <div class="badges-sheet">
      <h3>{lv() ? `Level ${lv()?.n}` : 'Your badges'}</h3>
      <Show when={lv()}>
        {(lv) => (
          <div class="lv-parts small muted" data-level-parts>
            <span>
              {lv().parts.weeks === 1 ? `${lv().parts.weeks} week trained` : `${lv().parts.weeks} weeks trained`}
            </span>
            <span>
              {lv().parts.badges === 1 ? `${lv().parts.badges} streak badge` : `${lv().parts.badges} streak badges`}
            </span>
            <span>
              {lv().parts.challenges === 1
                ? `${lv().parts.challenges} challenge done`
                : `${lv().parts.challenges} challenges done`}
            </span>
          </div>
        )}
      </Show>
      <h4 class="sec" style={{ 'margin-top': '16px' }}>
        Pin to your profile
      </h4>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        {`Pick up to ${PIN_MAX}. They sit next to your picture.`}
      </div>
      <Show
        when={earned().length}
        fallback={<div class="muted small">No badges yet. Four weeks in a row gets you the first one.</div>}
      >
        <div class={'badge-pick ' + sx(null, styles.badgePick).class} role="group" aria-label="Pin to your profile">
          <For each={earned()}>
            {(b) => {
              const on = () => pins().includes(b.id)
              return (
                <button
                  type="button"
                  class={'badge-opt' + (on() ? ' on' : '')}
                  aria-pressed={on() ? 'true' : 'false'}
                  onClick={() => flip(b.id)}
                >
                  <span class={'badge-opt-art ' + sx(null, styles.badgeOptArt).class}>
                    <BadgeMedal b={b} />
                  </span>
                  <span class={'badge-opt-t ' + sx(null, styles.badgeOptT).class}>{badgeName(b)}</span>
                  <Show when={on()}>
                    <Icon name="pin" class={'badge-opt-pin ' + sx(null, styles.badgeOptPin).class} />
                  </Show>
                </button>
              )
            }}
          </For>
        </div>
      </Show>
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={() => props.close()}>
        Done
      </Button>
    </div>
  )
}
export const profileBadgesSheet = (info?: StreakBadgesInfo | null) =>
  openSolidSheet((close) => <ProfileBadgesSheet info={info} close={close} />)
