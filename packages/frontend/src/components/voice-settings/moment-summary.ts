import type { AppState, CueMoment } from '../../lib/domain-types.ts'
import { linesFor } from '../../lib/voice-styles.ts'
import { voiceClipsOf } from '../../lib/voice-clips.ts'

/** What a moment's row says: that a clip of your own plays, else the first line, else that it is quiet. */
export function momentSummary(S: AppState, moment: CueMoment) {
  if (voiceClipsOf(S, moment).length) return 'Your clip'
  return linesFor(S, moment)[0] || 'Quiet'
}
