import type { RestSoundId } from '../../lib/rest-sounds.ts'
import { soundsOf, type RestKind, type SoundSource } from '../../lib/user-sounds.ts'

// Settings → Sound (#306): every end-of-rest sound, each played as it is picked so you hear it
// before the next rest does. The sheet stays open for the next one; Done closes it. Stored as
// S.restSound, with S.classicChime kept for an app from before (lib/rest-sounds.js restSoundOf).
export const REST_SOUND_LABEL: Record<string, string> = {
  chime: 'Chime (louder)',
  classic: 'Classic beeps',
  bell: 'Bell',
  beep: 'Beep-beep',
  whistle: 'Whistle',
  soft: 'Soft',
}
export const REST_SOUND_HINT: Partial<Record<RestSoundId, string>> = {
  classic: 'The quieter three-beep sound from before 1.3.9, instead of the louder chime.',
  bell: 'Ding-dong. Rest is over, class is in.',
  beep: 'Your sports watch, calling you back.',
  whistle: 'Coach wants you back on the bar.',
  soft: 'Gentle, for headphones or a quiet room.',
}

// A sound for each kind of rest (#165, idea by @kurktchiev): the end of a rest says what comes
// next without a look. Each kind follows the rest's sound until it is given one of its own
// (lib/user-sounds.js kindChoice, S.restSoundByKind).
export const REST_KIND_COPY: Record<RestKind, [title: string, hint: string]> = {
  warmup: ['After a warm-up set', 'The ramp is still going.'],
  work: ['Between working sets', 'Same exercise, next set.'],
  superset: ['Between superset rounds', 'Back to the top of the superset.'],
  exercise: ['Before the next exercise', 'Time to move on.'],
}
export const soundName = (S: SoundSource, id: string) => {
  if (typeof id === 'string' && id.startsWith('u:')) return soundsOf(S).find((e) => 'u:' + e.id === id)?.name || 'Sound'
  return REST_SOUND_LABEL[id] || 'Chime (louder)'
}
