import { useState } from 'react'
import type { ReactNode } from 'react'
import type { StoredMediaProps } from './custom-media-core.ts'
import { useMediaUrl } from './use-media-url.ts'
import Tile from './StoredMediaTile.tsx'
import { gifFrame, mediaHint } from './custom-media-core.ts'
import Icon from './Icon.tsx'

// Like the catalogue's GIFs: the animation plays, a tap switches to the still (the poster) and
// back, and a file that will not load falls back to the still, then to the tile.
export function CustomGif({ m, id, cls, name, toggle, mini }: StoredMediaProps<ReactNode>) {
  const [playing, setPlaying] = useState(true)
  const main = useMediaUrl(m)
  const poster = useMediaUrl(m.poster || null)
  const [failed, setFailed] = useState<'gif' | 'all' | null>(null) // 'gif' → the still is showing; 'all' → the tile
  const { showGif, src, broken } = gifFrame(playing, failed, main.url, poster.url)
  const onTap = () => {
    if (broken || failed) {
      setFailed(null)
      setPlaying(true)
      main.load()
      poster.load()
      return
    }
    setPlaying((p) => !p)
  }
  return (
    <div className={cls + (broken ? ' broken' : '')} id={id} onClick={onTap}>
      {broken ? (
        <Tile />
      ) : (
        <img
          decoding="async"
          draggable={false}
          src={src ?? undefined}
          alt={name}
          onError={() => setFailed(showGif ? 'gif' : 'all')}
        />
      )}
      {toggle}
      {!mini && !broken && !failed && (
        <span className="gifhint">
          <Icon name={playing ? 'pause' : 'play'} />
          {mediaHint(playing)}
        </span>
      )}
    </div>
  )
}
