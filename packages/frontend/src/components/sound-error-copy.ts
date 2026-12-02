/** The sentence for a sound that was refused (lib/sound-ingest.js MediaError codes). */
export function soundErrorText(e: unknown) {
  const err = e != null && typeof e === 'object' ? e : null
  switch (err && 'code' in err ? err.code : undefined) {
    case 'too-large':
      return `That file is too big. Max ${String(err && 'mb' in err ? err.mb : undefined)} MB.`
    case 'silent':
      return 'That file is all silence. Nothing to play.'
    default:
      return 'This sound cannot be read here. Try an MP3, M4A, WAV or OGG file.'
  }
}
