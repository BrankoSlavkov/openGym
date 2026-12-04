import { componentStyles } from '../TrainerPhotos.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerPhotos.styles.ts'
import { onSettled } from 'solid-js'
import { fmtDate } from '../../lib/format.ts'
import Icon from '../Icon.tsx'
import type { PhotoProps } from './create-photo.ts'
import { createPhoto } from './create-photo.ts'

export function Big(props: PhotoProps & { onClose: () => void }) {
  const photo = createPhoto(props)
  onSettled(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <figure class={sx('tr-ph-big', componentStyles.trPhBig).class}>
      {photo().url ? (
        <img src={photo().url ?? undefined} alt={`Photo from ${fmtDate(props.p.d)}`} />
      ) : (
        <div class={sx('tr-ph-wait', styles.trPhWait).class} />
      )}
      <figcaption>
        <span>{fmtDate(props.p.d)}</span>
        <button class="tr-x" onClick={props.onClose} aria-label="Close">
          <Icon name="xmark" />
        </button>
      </figcaption>
    </figure>
  )
}
