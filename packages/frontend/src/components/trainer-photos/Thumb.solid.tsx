/** @jsxImportSource @solidjs/web */
import { createMemo } from 'solid-js'
import { fmtDate } from '../../lib/format.ts'
import Icon from '../Icon.solid.tsx'
import type { Photo } from './create-photo.solid.ts'
import type { PhotoProps } from './create-photo.solid.ts'
import { createPhoto } from './create-photo.solid.ts'

export function Thumb(props: PhotoProps & { onOpen: (photo: Photo) => void }) {
  const photo = createPhoto(props)
  const label = createMemo(() => `Photo from ${fmtDate(props.p.d)}`)
  return (
    <button
      class={'tr-ph' + (photo().url ? ' in' : '')}
      onClick={() => photo().url && props.onOpen(props.p)}
      disabled={!photo().url}
      aria-label={label()}
    >
      {photo().url ? (
        <img src={photo().url ?? undefined} alt="" draggable={false} />
      ) : photo().failed ? (
        <Icon name="image" />
      ) : null}
      <span class="tr-ph-d" aria-hidden="true">
        {fmtDate(props.p.d).replace(/\s\d{4}$/, '')}
      </span>
    </button>
  )
}
