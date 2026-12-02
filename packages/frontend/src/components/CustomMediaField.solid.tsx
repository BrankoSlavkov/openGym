/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, Show, untrack } from 'solid-js'
import { mediaOf, fmtClip } from '../lib/media-refs.ts'
import { mediaStore } from '../lib/media-store.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { MB, fmtMB } from '../lib/media-limits.ts'
import { sx } from '../solid/sx.ts'
import { styles } from './CustomMediaField.styles.ts'
import { createMediaPicker } from './create-media-picker.solid.ts'
import { takeMediaFile, type CustomMediaFieldProps } from './media-picker-core.ts'
import { CustomThumb } from './CustomThumb.solid.tsx'
import { Button, Row } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'

export default function CustomMediaField(props: CustomMediaFieldProps) {
  const picker = createMediaPicker()
  const media = createMemo(() => mediaOf({ media: props.media }))
  let fileInput: HTMLInputElement | undefined
  // Keep the draft's files out of local cleanup as long as it is open.
  createEffect(
    () => JSON.stringify([media()?.hash, media()?.poster?.hash]),
    () =>
      untrack(() => {
        const m = media()
        if (m) return mediaStore.hold([m.hash, m.poster?.hash])
      }),
  )
  const subtitle = () => (
    <Show when={media()} fallback="Optional. A picture makes it easier to spot in a list.">
      {(m) => (
        <span {...sx('cmf-sub', styles.cmfSub)}>
          <Icon name={m().kind === 'image' ? 'image' : 'play'} />
          {m().dur != null && m().kind !== 'image' ? fmtClip(m().dur) + ' · ' : ''}
          {`${fmtMB(Math.max(0.1, m().size / MB), { fixed: true })} MB`}
        </span>
      )}
    </Show>
  )
  return (
    <div {...sx('cmf', styles.cmf)}>
      <Row icon="image" iconTint="var(--blue)" title="Photo, GIF or video" subtitle={subtitle()}>
        <div class="cmf-act">
          <Show when={media()}>
            {(m) => (
              <span class="cmf-thumb">
                <CustomThumb ex={{ custom: true, media: m() }} />
              </span>
            )}
          </Show>
          <Show when={picker.showAdd()}>
            <Button
              variant="tinted"
              size="sm"
              icon={picker.busy() ? undefined : 'image'}
              disabled={!picker.canAdd()}
              aria-label={picker.busy() ? undefined : nameIn('Photo, GIF or video', media() ? 'Change' : 'Add')}
              onClick={() => fileInput?.click()}
            >
              {picker.busy() ? picker.busyLabel() : media() ? 'Change' : 'Add'}
            </Button>
          </Show>
          <Show when={media()}>
            <Button
              variant="ghost"
              size="sm"
              icon="xmark"
              aria-label={nameIn('Photo, GIF or video', 'Remove')}
              title="Remove"
              disabled={picker.busy()}
              onClick={() => {
                picker.setWarning(null)
                props.onChange({ media: null })
              }}
            />
          </Show>
        </div>
      </Row>
      <input
        ref={(el) => (fileInput = el)}
        type="file"
        accept="image/*,video/*"
        hidden
        onChange={async (event) => {
          const got = await picker.pick(takeMediaFile(event.currentTarget))
          if (got) props.onChange({ media: got })
        }}
      />
      <Show when={picker.warning()}>
        <div class="small dim cmf-note">{picker.warning()}</div>
      </Show>
      <Show when={picker.note()}>
        <div class="small dim cmf-note">{picker.note()}</div>
      </Show>
      <input
        class="input cmf-link"
        type="url"
        inputmode="url"
        autocapitalize="off"
        autocorrect="off"
        spellcheck={false}
        dir={props.url ? 'ltr' : undefined}
        placeholder="Video or guide link (optional)"
        value={props.url || ''}
        onInput={(event) => props.onChange({ url: event.currentTarget.value })}
      />
    </div>
  )
}
