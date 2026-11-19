// The profile's settings that are more than a scalar: reminders, streak rules, the deload cycle,
// monthly challenges, cardio goals, sounds, the avatar and the other small records. Each syncs as
// one setting (stamped in `edited`, sync-merge.ts stampEdits) unless said otherwise.
import type { CopyOrigin, EpochMs, HHMM, ISODate, MediaRef, WeekKey, WeightUnit } from './common.ts'

/** The missed-workout nudge's voice (lib/nudge.ts NUDGE_TONES). */
export type NudgeTone = 'friendly' | 'guilt' | 'drill'

/** S.reminder: the "workout planned today" push and the nudge; the server reads it (api/nudge.ts). */
export interface Reminder {
  on?: boolean
  time?: HHMM
  /** IANA zone of the user's clock. */
  tz?: string | null
  nudge?: boolean
  tone?: NudgeTone
}

/** The per-set effort scale that is logged (S.effort; history.ts effortOf). null: never chose. */
export type EffortScale = 'none' | 'rir' | 'rpe'

/**
 * S.wc: which optional control groups the workout screen shows (lib/workout-controls.ts
 * WC_DEFAULT is the full list and the defaults).
 */
export interface WorkoutControlsSetting {
  steppers?: boolean
  setShortcuts?: boolean
  pairButtons?: boolean
  exerciseButtons?: boolean
  exerciseChips?: boolean
  muscleMap?: boolean
  swipeSets?: boolean
}

/** How forgiving the week streak is (api/coach/core/streak.ts STREAK_RULES). */
export type StreakRuleId = 'off' | 'gentle' | 'generous'
/** S.streakRule: the rule in force since a week, and the earlier ones (lib/streak-rule.ts). */
export interface StreakRuleSetting {
  rule: StreakRuleId
  /** The first week it applies to; null is "every week". */
  since: WeekKey | null
  history?: { rule: StreakRuleId; since: WeekKey | null }[]
}
/** S.streakSeen: the celebration last shown (lib/streak.ts streakCelebration). */
export interface StreakSeen {
  badge?: number
  wk?: WeekKey | null
}
/** S.flameIcon / S.freezeIcon: an icon of the set or an emoji, with its colour (lib/streak-icons.ts). */
export interface StreakIcon {
  k: 'icon' | 'emoji'
  v: string
  /** '#rrggbb'. */
  c?: string
}

/** S.deloadCycle: a deload every N weeks and the week-by-week changes to it (lib/deload-cycle.ts). */
export interface DeloadCycle {
  /** 4 to 12, or 0 for none on a schedule. */
  every?: number
  from?: WeekKey
  /** Suggest one when the signals say so; on unless false. */
  auto?: boolean
  shift?: WeekKey[]
  extra?: WeekKey[]
  skip?: WeekKey[]
  dismissed?: WeekKey
}

/** One picked monthly challenge: its id, the goal, and the unit a volume goal is in. */
export interface ChallengePick {
  id: string
  n: number
  u?: WeightUnit
}
/** S.challenges['YYYY-MM']: the month's picks and the ones done (lib/challenges.ts). */
export interface ChallengeMonth {
  picked?: ChallengePick[]
  done?: string[]
  /** When the picks were made (ms). */
  at?: EpochMs
}

/** One weekly cardio goal (S.cardioGoals; lib/cardio-goals.ts): `v` minutes, km or sessions. */
export interface CardioGoal {
  /** 'any' or a sport or cardio kind. */
  kind: string
  unit: 'min' | 'km' | 'n'
  v: number
}

/** One of the user's own sounds (S.sounds; lib/user-sounds.ts). */
export interface UserSound {
  origin?: CopyOrigin
  id: string
  name: string
  /** A MediaRef of kind 'audio'. */
  m: MediaRef
  /** A voice clip: the spoken-cue moment it is played at (lib/voice-clips.ts); not a sound for a slot. */
  voice?: CueMoment
}
/** A built-in sound id, or 'u:<id>' for one's own (lib/user-sounds.ts). */
export type SoundId = string
/** S.restSoundByKind: the end-of-rest sound per kind of rest; the rest follow S.restSound. */
export interface RestSoundByKind {
  warmup?: SoundId
  work?: SoundId
  superset?: SoundId
  exercise?: SoundId
}

/** The spoken cues' style (S.cueStyle; lib/voice-styles.ts). */
export type CueStyle = 'plain' | 'calm' | 'drill' | 'hype' | 'deadpan' | 'own'
/** The moments a spoken cue can be said at (lib/voice-styles.ts MOMENTS). */
export type CueMoment = 'restStart' | 'tenLeft' | 'restOver' | 'lastSet' | 'record'
/** S.cueLines: the user's own lines per moment. */
export type CueLines = Partial<Record<CueMoment, string[]>>

/** S.avatar: a picture this device encoded, or one of the presets (lib/avatar.ts). */
export interface Avatar {
  m?: MediaRef
  preset?: string
}

/** S.wrapped: the years whose Wrapped was opened or put away (lib/wrapped.ts). */
export interface WrappedSeen {
  opened?: number[]
  dismissed?: number[]
}

/** S.hints: one-time hints already shown to this profile. */
export interface HintsSeen {
  swipeSets?: boolean
}

/** S.muscleTargets[slug]: the weekly hard-set range to aim for (lib/muscle-targets.ts). */
export type MuscleTargetRange = [low: number, high: number]

/** S.unitSet: when the unit was last switched, and whether the numbers were converted. */
export interface UnitSet {
  at?: EpochMs
  /** false: the switch only relabelled (the numbers were in the new unit all along). */
  convert?: boolean
}

/** S.cardioBy[exId]: how a cardio exercise is logged; absent is by speed (lib/distance.ts). */
export type CardioBy = 'speed' | 'distance'

/** A day of the plan per weekday: one routine id or several (S.week; '0' is Sunday). */
export type WeekPlan = Record<string, string | string[]>
/**
 * Per date, a routine id or 'rest', winning over the weekday plan (S.dayPlan). A list of ids is
 * several sessions planned on one date by an API client (history.ts effectiveRoutineIds).
 */
export type DayPlan = Record<ISODate, string | string[]>

/** S.wstep: the weight step per unit for exercises without their own (lib/weight-step.ts); 0 is the default. */
export type WeightSteps = Partial<Record<WeightUnit, number>>
