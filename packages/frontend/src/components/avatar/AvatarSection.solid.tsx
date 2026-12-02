/** @jsxImportSource @solidjs/web */
// The profile picture's editor on the Account page (migration-plan.md, D1; was AvatarSection in
// Avatar.tsx, lib/avatar.ts): the face, then choose, icons, remove. A photo is picked with a plain
// file input (the camera or the library on a phone, through the browser's own chooser), framed in a
// round crop (AvatarCropSheet) and kept in the media store like any other photo of the profile.
import { createMemo, For, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { avatarOf, setAvatarPreset, clearAvatar, AVATAR_PRESETS } from '../../lib/avatar.ts'
import { streakInfo } from '../../lib/streak.ts'
import { isOn } from '../../lib/modules.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Avatar.styles.ts'
import Glyph from '../Glyph.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'
import { Section, Row } from '../ui.solid.ts'
import { AvatarFace } from './AvatarFace.solid.tsx'
import { AvatarCropSheet } from './AvatarCropSheet.solid.tsx'
import { PinnedBadges, profileBadgesSheet } from './react-avatar-parts.ts'

const toast = (m: string) => useUI.getState().toast(m)

export function AvatarSection(props: { name?: string | null; signedIn?: boolean }) {
  const raw = useStore.select((s) => s.S.avatar)
  const has = createMemo(() => !!avatarOf({ avatar: raw() }))
  const motivation = useStore.select((s) => isOn(s.S, 'motivation'))
  // It goes to the other devices only through a server that says it keeps it (media.avatar).
  const keeps = useStore.select((s) => !!s.config?.media?.avatar)
  const synced = () => !!props.signedIn && keeps()
  let file: HTMLInputElement | undefined
  const pick = () => file?.click()
  const onFile = (ev: Event & { currentTarget: HTMLInputElement }) => {
    const input = ev.currentTarget
    const f = input.files && input.files[0]
    input.value = ''
    if (f) openSolidSheet((close) => <AvatarCropSheet file={f} close={close} />)
  }
  const remove = () => {
    useStore.getState().update((s) => {
      clearAvatar(s)
    })
    toast('Picture removed. Back to the letter.')
  }
  return (
    <Section
      title="Profile picture"
      footer={
        synced()
          ? 'Only you see it, here and on your other devices. Not even an admin can.'
          : 'Only you see it, and it stays on this device.'
      }
    >
      <div class="lrow av-edit">
        <button type="button" {...sx('av-edit-face', styles.avEditFace)} onClick={pick} aria-label="Choose a photo">
          <AvatarFace name={props.name} class="sp-avatar av-lg" />
          <span {...sx('av-edit-badge', styles.avEditBadge)} aria-hidden="true">
            <Icon name="camera" />
          </span>
        </button>
      </div>
      <Row icon="image" iconTint="var(--acc)" title="Choose a photo" accessory="chevron" onClick={pick} />
      <Row
        icon="smile"
        iconTint="var(--orange)"
        title="Pick an icon"
        accessory="chevron"
        onClick={() => openSolidSheet((close) => <AvatarPresetSheet close={close} />)}
      />
      {/* Badges pinned beside the picture (lib/levels.js); the same sheet as Stats → Week streak → Level. */}
      <Show when={motivation()}>
        <Row
          icon="medal"
          iconTint="var(--yellow)"
          title="Badges on your profile"
          accessory="chevron"
          value={<ReactIsland component={PinnedBadges} props={{}} />}
          onClick={() => profileBadgesSheet(streakInfo(useStore.getState().S))}
        />
      </Show>
      <Show when={has()}>
        <Row icon="trash" iconTint="var(--red)" title="Remove picture" danger onClick={remove} />
      </Show>
      {/* accept image/*: the phone's own chooser offers the camera and the library. */}
      <input ref={(el) => (file = el)} type="file" accept="image/*" hidden onChange={onFile} data-avatar-input />
    </Section>
  )
}

function AvatarPresetSheet(props: { close: () => void }) {
  const raw = useStore.select((s) => s.S.avatar)
  const cur = createMemo(() => avatarOf({ avatar: raw() }))
  const choose = (id: string) => {
    useStore.getState().update((s) => {
      setAvatarPreset(s, id)
    })
    props.close()
    toast('Picture set. Looking sharp.')
  }
  return (
    <>
      <h3>Pick an icon</h3>
      <div {...sx('av-presets', styles.avPresets)} role="list">
        <For each={AVATAR_PRESETS}>
          {(p) => {
            const on = () => {
              const c = cur()
              return c?.type === 'preset' && c.id === p.id
            }
            return (
              <button
                type="button"
                role="listitem"
                class={['av-preset', { on: on() }]}
                aria-pressed={on() ? 'true' : 'false'}
                aria-label={p.emoji}
                onClick={() => choose(p.id)}
                data-avatar-preset={p.id}
              >
                <Glyph icon={p.icon} emoji={p.emoji} />
              </button>
            )
          }}
        </For>
      </div>
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}
