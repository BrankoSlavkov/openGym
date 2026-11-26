/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import { fmtDate } from '../../lib/format.ts'
import { CustomThumb } from '../../shell/react-parts.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { sx } from '../../solid/sx.ts'
import Icon from '../Icon.solid.tsx'
import type { CameraPhoto } from '../PhotoCamera.solid.tsx'
import { componentStyles, styles } from '../PhotoCamera.styles.ts'

interface OverlayControlsProps {
  photos: CameraPhoto[]
  ghost: number
  opacity: number
  choosing: boolean
  togglePicker: () => void
  choose: (index: number) => void
  changeOpacity: (value: string) => void
  canSnap: boolean
  snap: () => void
}

export default function CameraOverlayControls(props: OverlayControlsProps) {
  return (
    <div class="pc-controls">
      <Show when={props.choosing && props.photos.length > 0}>
        <div class="pc-picks" role="listbox" aria-label="Overlay">
          <button
            type="button"
            role="option"
            aria-selected={props.ghost < 0 ? 'true' : 'false'}
            class={['pc-pick pc-off', props.ghost < 0 && 'on']}
            onClick={() => props.choose(-1)}
          >
            Off
          </button>
          <For each={props.photos.slice(0, 24)} keyed={(photo) => photo.key}>
            {(photo, index) => (
              <button
                type="button"
                role="option"
                aria-selected={props.ghost === index() ? 'true' : 'false'}
                aria-label={fmtDate(photo().d, true, true)}
                class={['pc-pick', props.ghost === index() && 'on']}
                onClick={() => props.choose(index())}
              >
                <ReactIsland component={CustomThumb} props={{ ex: { custom: true, media: photo().m } }} />
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.photos[props.ghost] && !props.choosing}>
        <label {...sx('pc-opacity', componentStyles.pcOpacity)}>
          <Icon name="image" />
          <input
            type="range"
            min="0.1"
            max="0.9"
            step="0.05"
            value={props.opacity}
            onInput={(e) => props.changeOpacity(e.currentTarget.value)}
            aria-label="Overlay strength"
          />
        </label>
      </Show>
      <div {...sx('pc-row', styles.pcRow)}>
        <button
          type="button"
          class={['pc-side', props.choosing && 'on']}
          disabled={!props.photos.length}
          aria-expanded={props.choosing ? 'true' : 'false'}
          onClick={() => props.togglePicker()}
        >
          <Icon name="sides" />
          <span>{props.photos[props.ghost] ? 'Overlay' : 'No overlay'}</span>
        </button>
        <button
          type="button"
          class="pc-shutter"
          aria-label="Take photo"
          disabled={!props.canSnap}
          onClick={() => props.snap()}
        />
        <span class="pc-side pc-spacer" aria-hidden="true" />
      </div>
    </div>
  )
}
