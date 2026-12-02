import { useState } from 'react'
import type { ReactNode } from 'react'
import type { StoredMediaProps } from './custom-media-core.ts'
import { useMediaUrl } from './use-media-url.ts'
import Tile from './StoredMediaTile.tsx'

export function CustomImage({ m, id, cls, name, toggle }: StoredMediaProps<ReactNode>) {
  const main = useMediaUrl(m)
  const [broken, setBroken] = useState(false)
  const ok = main.url && !broken
  return (
    <div
      className={cls + (ok ? '' : ' broken')}
      id={id}
      onClick={() => {
        if (!ok) {
          setBroken(false)
          main.load()
        }
      }}
    >
      {ok ? (
        <img
          decoding="async"
          draggable={false}
          src={main.url ?? undefined}
          alt={name}
          onError={() => setBroken(true)}
        />
      ) : (
        <Tile />
      )}
      {toggle}
    </div>
  )
}
