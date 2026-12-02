// The round face of the profile picture (lib/avatar.ts) for the React Settings root, until D4 makes
// it Solid. The editor on the Account page and the Solid face are components/avatar/ (D1). Without a
// picture, while it loads, offline or when its file never arrives, the first letter of the name shows.
import { useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { avatarOf, initialOf } from '../lib/avatar.ts'
import { useMediaUrl } from './CustomMedia.tsx'
import Glyph from './Glyph.tsx'
import Icon from './Icon.tsx'

/**
 * The round face: the photo, else the built-in picture, else the name's first letter, else the
 * person icon. `name` is whose letter to show (null: no letter, the icon). Decorative; the name is
 * always written beside it.
 */
interface AvatarFaceProps {
  name?: string | null
  className?: string
}
export function AvatarFace({ name = null, className = 'sp-avatar' }: AvatarFaceProps) {
  const S = useStore((s) => s.S)
  const a = avatarOf(S)
  const photo = a?.type === 'photo' ? a.m : null
  const { url, status } = useMediaUrl(photo)
  const [broken, setBroken] = useState<string | null>(null)
  const initial = initialOf(name)
  const showPhoto = photo && status === 'ready' && url && broken !== url
  const kind = showPhoto ? 'photo' : a?.type === 'preset' ? 'preset' : initial ? 'letter' : 'none'
  return (
    <span className={className + (kind !== 'none' ? ' on' : '') + ' av-' + kind} aria-hidden="true" data-avatar={kind}>
      {showPhoto ? (
        <img src={url} alt="" draggable="false" decoding="async" onError={() => setBroken(url)} />
      ) : kind === 'preset' && a?.type === 'preset' ? (
        <Glyph icon={a.icon} emoji={a.emoji} />
      ) : (
        initial || <Icon name="personCircle" />
      )}
    </span>
  )
}
