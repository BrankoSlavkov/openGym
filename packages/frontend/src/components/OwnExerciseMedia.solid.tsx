/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { clearExMedia, serverTakesExMedia, setExMedia, setExMediaShow } from '../lib/ex-media.ts'
import { isCustomEx } from '../lib/exercises.ts'
import { ownMediaOf } from './media-core.ts'
import { takeMediaFile } from './media-picker-core.ts'
import { createMediaPicker } from './create-media-picker.solid.ts'
import { CustomThumb } from './CustomThumb.solid.tsx'
import { Button, Row, Segmented } from './ui.solid.ts'

export default function OwnExerciseMedia(props: { ex: { id: string; missing?: boolean; custom?: boolean } }) {
  const entries = useStore.select((s) => s.S.exMedia)
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const own = createMemo(() => ownMediaOf(props.ex.id, entries()?.[props.ex.id]))
  const picker = createMediaPicker()
  const update = useStore.getState().update
  let fileInput: HTMLInputElement | undefined
  return (
    <Show when={!props.ex.missing && !isCustomEx(props.ex) && serverTakesExMedia(user(), config())}>
      <div class="sect-b own-media">
        <Row
          icon="camera"
          iconTint="var(--indigo)"
          title="Your photo or video"
          subtitle={
            own()
              ? 'Only you see it. It travels with your account.'
              : 'Show how you do it, on your own machine. Only you see it.'
          }
        >
          <div class="cmf-act">
            <Show when={own()}>
              {(entry) => (
                <span class="cmf-thumb">
                  <CustomThumb ex={{ custom: true, media: entry().m }} />
                </span>
              )}
            </Show>
            <Show when={picker.showAdd()}>
              <Button
                variant="tinted"
                size="sm"
                icon={picker.busy() ? undefined : 'camera'}
                disabled={!picker.canAdd()}
                aria-label={picker.busy() ? undefined : nameIn('Your photo or video', own() ? 'Change' : 'Add')}
                onClick={() => fileInput?.click()}
              >
                {picker.busy() ? picker.busyLabel() : own() ? 'Change' : 'Add'}
              </Button>
            </Show>
            <Show when={own()}>
              <Button
                variant="ghost"
                size="sm"
                icon="xmark"
                aria-label={nameIn('Your photo or video', 'Remove')}
                title="Remove"
                disabled={picker.busy()}
                onClick={() =>
                  update((s) => {
                    clearExMedia(s, props.ex.id)
                  })
                }
              />
            </Show>
          </div>
        </Row>
        <Show when={own()}>
          {(entry) => (
            <Row icon="image" iconTint="var(--blue)" title="Show first">
              <Segmented
                value={entry().show}
                onChange={(v) =>
                  update((s) => {
                    setExMediaShow(s, props.ex.id, v)
                  })
                }
                options={[
                  { value: 'own', label: 'Yours' },
                  { value: 'stock', label: 'Animation' },
                ]}
              />
            </Row>
          )}
        </Show>
        <input
          ref={(el) => (fileInput = el)}
          type="file"
          accept="image/*,video/*"
          hidden
          onChange={async (event) => {
            const id = props.ex.id
            const got = await picker.pick(takeMediaFile(event.currentTarget))
            if (got)
              update((s) => {
                setExMedia(s, id, got)
              })
          }}
        />
        <Show when={picker.warning()}>
          <div class="small dim cmf-note">{picker.warning()}</div>
        </Show>
        <Show when={picker.note()}>
          <div class="small dim cmf-note">{picker.note()}</div>
        </Show>
      </div>
    </Show>
  )
}
