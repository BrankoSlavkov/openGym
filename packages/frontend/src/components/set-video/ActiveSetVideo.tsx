// The player under a set in the running session, with Film again and Remove.
import { useStore } from '../../store/useStore.ts'
import type { MediaRef } from '../../lib/domain-types.ts'
import { detachSetVideo, type SetPlace } from '../../lib/set-videos.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../SetVideo.styles.ts'
import { filmSetSheet } from '../sheets/sheets-lazy.ts'
import FormVideoPlayer from './FormVideoPlayer.tsx'

export default function ActiveSetVideo(props: { m: MediaRef; at: SetPlace; label?: string; refilmTitle: string }) {
  return (
    <div {...sx('fv-inline', styles.fvInline)}>
      <FormVideoPlayer
        m={props.m}
        label={props.label}
        compact
        onRefilm={() => filmSetSheet(props.at, props.refilmTitle)}
        onRemove={() =>
          useStore.getState().update((s) => {
            detachSetVideo(s, props.at, props.m.hash)
          })
        }
      />
    </div>
  )
}
