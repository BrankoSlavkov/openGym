// Brings the files of the sounds of one's own (lib/user-sounds.js) onto this device: each one the
// media store does not have yet is fetched from the server (lib/media-sync.js fetchToStore, which
// checks it against its hash and type). Quiet on failure: no server, offline, a guest; the timer
// plays the chime for a sound whose file is not here.
import { soundsOf } from './user-sounds.ts'
import { allVoiceClips } from './voice-clips.ts'
import { mediaStore } from './media-store.ts'
import { fetchToStore } from './media-sync.ts'
import type { AppState } from './domain-types.ts'
import type { FetchExpect } from './media-sync.ts'
import type { MediaStore } from './media-store.ts'

export async function ensureSoundFiles(
  S?: Pick<AppState, 'sounds'> | null | undefined,
  {
    store = mediaStore,
    fetch = fetchToStore,
  }: { store?: Pick<MediaStore, 'has'>; fetch?: (hash: string, expect?: FetchExpect) => Promise<unknown> } = {},
): Promise<string[]> {
  const got: string[] = []
  // The voice clips (lib/voice-clips.js) too: they are sounds of one's own, for the spoken cues.
  for (const e of [...soundsOf(S), ...allVoiceClips(S)]) {
    try {
      if (await store.has(e.m.hash)) continue
      await fetch(e.m.hash, { mime: e.m.mime, size: e.m.size })
      got.push(e.m.hash)
    } catch {
      /* not now */
    }
  }
  return got
}
