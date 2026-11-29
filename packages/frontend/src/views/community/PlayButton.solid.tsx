/** @jsxImportSource @solidjs/web */
import { createSignal, onSettled } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { createSharedFile } from './create-shared-file.solid.ts'

export default function PlayButton(props: { hash: string; size?: number }) {
  const url = createSharedFile(
    () => props.hash,
    () => props.size,
  )
  const [on, setOn] = createSignal(false)
  let audio: HTMLAudioElement | undefined
  let live = true
  onSettled(() => () => {
    live = false
    audio?.pause()
    if (audio) audio.onended = null
  })
  const toggle = (e: MouseEvent) => {
    e.stopPropagation()
    const src = url()
    if (!src) return
    if (on()) {
      audio?.pause()
      setOn(false)
      return
    }
    const a = audio ?? (audio = new Audio(src))
    a.currentTime = 0
    a.onended = () => setOn(false)
    void a
      .play()
      .then(() => {
        if (live) setOn(true)
      })
      .catch(() => {
        if (live) setOn(false)
      })
  }
  return (
    <button
      type="button"
      {...sx(null, x.play, on() && x.playing)}
      onClick={toggle}
      disabled={!url()}
      aria-label={on() ? 'Stop' : 'Play'}
      aria-pressed={on() ? 'true' : 'false'}
    >
      <Icon name={on() ? 'pause' : 'play'} />
    </button>
  )
}
