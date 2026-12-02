import { useStore } from '../../store/useStore.ts'
import { hush, speak, voiceOpts, type SpeechOptions } from '../../lib/speech.ts'

export const sayIt = (text: string, extra: SpeechOptions = {}) => {
  hush()
  void speak(text, { ...voiceOpts(useStore.getState().S), queue: false, ...extra })
}
