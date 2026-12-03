/** @jsxImportSource @solidjs/web */
// The small badge under a set row with a form video, in Solid (migration-plan.md, E1; the React one is
// in SetVideo.tsx): its length, and a tap that opens or closes the player right there.
import { Show } from 'solid-js'
import type { MediaRef } from '../../lib/domain-types.ts'
import { fmtClip } from '../../lib/media-refs.ts'
import Icon from '../Icon.solid.tsx'

export default function SetVideoBadge(props: { m: MediaRef; open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      class={['fv-badge', { on: props.open }]}
      aria-expanded={props.open ? 'true' : 'false'}
      onClick={() => props.onToggle()}
    >
      <Icon name="camera" />
      <span>Form video</span>
      <Show when={props.m.dur != null}>
        <span class="dim" dir="ltr">
          {fmtClip(props.m.dur)}
        </span>
      </Show>
      <Icon name={props.open ? 'chevronUp' : 'chevronDown'} />
    </button>
  )
}
