/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The profile picture in Solid (migration-plan.md, D1; the React face keeps Avatar.test.tsx until D4):
// the round face and the editor on the Account page. The real store, a memory media store.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../../lib/media-store.ts'
import { mount, settle, unmountAll, unmountLast } from '../account/account.test-util.tsx'
import { interact } from '../../test-mount.ts'
import { AvatarFace } from './AvatarFace.solid.tsx'
import { AvatarSection } from './AvatarSection.solid.tsx'
import type { AppState } from '../../lib/domain-types.ts'

const HASH = 'c'.repeat(64)
const PHOTO = { m: { kind: 'image', hash: HASH, mime: 'image/webp', size: 9000, width: 256, height: 256, at: 1 } }
let media: ReturnType<typeof createMediaStore>
const face = (host: ParentNode) => host.querySelector<HTMLElement>('[data-avatar]')
const withAvatar = (avatar?: unknown) =>
  useStore.setState({ S: { ...structuredClone(DEF), avatar: avatar as AppState['avatar'] } })

beforeEach(() => {
  withAvatar(undefined)
  useStore.setState({ user: null, config: null })
  media = createMediaStore(memoryBackend(), {
    objectURL: { createObjectURL: () => 'blob:t/1', revokeObjectURL: () => {} },
  })
  _setMediaStore(media)
})
afterEach(() => {
  unmountAll()
  _setMediaStore(null)
})

describe('the profile picture', () => {
  it('shows the first letter without a picture, the icon without a name', async () => {
    const a = mount(() => <AvatarFace name="ana" />)
    await settle()
    expect(face(a)?.dataset.avatar).toBe('letter')
    expect(face(a)?.textContent).toBe('A')
    const b = mount(() => <AvatarFace name={null} />)
    await settle()
    expect(face(b)?.dataset.avatar).toBe('none')
    expect(face(b)?.querySelector('svg')).toBeTruthy()
  })

  it('shows the photo from the local store, and the letter when its file is not here', async () => {
    withAvatar(PHOTO)
    const a = mount(() => <AvatarFace name="Ana" />)
    await settle(6)
    expect(face(a)?.dataset.avatar).toBe('letter') // not in the store, nobody to fetch it from
    unmountLast()
    await media.put(HASH, new Blob(['x'], { type: 'image/webp' }), { mime: 'image/webp' })
    const b = mount(() => <AvatarFace name="Bo" />)
    await settle(6)
    expect(face(b)?.dataset.avatar).toBe('photo')
    expect(face(b)?.querySelector('img')?.getAttribute('src')).toBe('blob:t/1')
  })

  it('falls back to the letter when the picture fails to load', async () => {
    withAvatar(PHOTO)
    await media.put(HASH, new Blob(['x'], { type: 'image/webp' }), { mime: 'image/webp' })
    const host = mount(() => <AvatarFace name="Ana" />)
    await settle(6)
    interact(() => {
      face(host)?.querySelector('img')?.dispatchEvent(new Event('error'))
    })
    expect(face(host)?.dataset.avatar).toBe('letter')
    expect(face(host)?.textContent).toBe('A')
  })

  it('a built-in picture shows on the tint, and the editor offers to remove it', async () => {
    withAvatar({ preset: 'flame' })
    const host = mount(() => <AvatarSection name="Ana" signedIn={false} />)
    await settle()
    expect(face(host)?.dataset.avatar).toBe('preset')
    expect(host.textContent).toContain('Remove picture')
    expect(host.textContent).toContain('stays on this device')
    expect(host.querySelector('input[type=file]')?.getAttribute('accept')).toBe('image/*')
    const remove = [...host.querySelectorAll<HTMLElement>('.lrow')].find((b) =>
      b.textContent.includes('Remove picture'),
    )
    interact(() => remove?.click())
    expect(useStore.getState().S.avatar).toBeUndefined()
    await settle()
    expect(host.textContent).not.toContain('Remove picture')
  })

  it('says it syncs only where the server keeps it', async () => {
    useStore.setState({ user: { id: 'u1', name: 'Ana' }, config: { media: { imageMB: 2 } } })
    const host = mount(() => <AvatarSection name="Ana" signedIn />)
    await settle()
    expect(host.textContent).toContain('stays on this device')
    useStore.setState({ config: { media: { imageMB: 2, avatar: true } } })
    await settle()
    expect(host.textContent).toContain('Not even an admin can.')
  })
})
