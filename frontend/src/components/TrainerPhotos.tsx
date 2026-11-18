// A member's progress photos in the trainer dashboard (components/TrainerMember.jsx). The trainer
// fetches each file through GET /api/trainer/member/photo, which checks the photos grant every
// time; the bytes live in an object URL for as long as the card is on screen and nowhere else.
// In "See what Marco sees" the member looks at their own files, from this device first.
import { componentStyles } from './TrainerPhotos.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './TrainerPhotos.styles.ts'
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.ts'
import { fmtDate } from '../lib/format.ts'
import { photoBlob } from '../lib/trainer-api.ts'
import { apiBlob } from '../lib/api.ts'
import { mediaStore } from '../lib/media-store.ts'
import { Button } from './ui.tsx'
import Icon from './Icon.tsx'

type Photo = { hash: string; d: string }
type Photos = { count: number; items?: Photo[] }
type PhotoProps = { p: Photo; memberId: string | null }

const PAGE = 9

// One photo's URL: { url, failed }. Revoked (or released) the moment it leaves the screen.
function usePhoto(hash: string, memberId: string | null) {
  const [st, setSt] = useState<{ url: string | null; failed: boolean }>({ url: null, failed: false })
  useEffect(() => {
    let alive = true,
      held = false
    let own: string | null = null
    const done = (url: string | null) => {
      if (alive) setSt({ url, failed: !url })
    }
    ;(async () => {
      if (!memberId) {
        try {
          const u = await mediaStore.url(hash)
          if (u) {
            held = true
            if (!alive) {
              mediaStore.release(hash)
              return
            }
            return done(u)
          }
        } catch {
          /* not on this device */
        }
      }
      try {
        const b = memberId ? await photoBlob(memberId, hash) : await apiBlob('/api/media/' + hash)
        own = URL.createObjectURL(b)
        if (!alive) {
          URL.revokeObjectURL(own)
          return
        }
        done(own)
      } catch {
        done(null)
      }
    })()
    return () => {
      alive = false
      if (own) URL.revokeObjectURL(own)
      if (held) mediaStore.release(hash)
    }
  }, [hash, memberId])
  return st
}

function Thumb({ p, memberId, onOpen }: PhotoProps & { onOpen: (photo: Photo) => void }) {
  const { url, failed } = usePhoto(p.hash, memberId)
  const label = t('Photo from {0}', fmtDate(p.d))
  return (
    <button
      className={'tr-ph' + (url ? ' in' : '')}
      onClick={() => url && onOpen(p)}
      disabled={!url}
      aria-label={label}
    >
      {url ? <img src={url} alt="" draggable="false" /> : failed ? <Icon name="image" /> : null}
      <span className="tr-ph-d" aria-hidden="true">
        {fmtDate(p.d).replace(/\s\d{4}$/, '')}
      </span>
    </button>
  )
}

function Big({ p, memberId, onClose }: PhotoProps & { onClose: () => void }) {
  const { url } = usePhoto(p.hash, memberId)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <figure className={'tr-ph-big ' + stylex.props(componentStyles.trPhBig).className}>
      {url ? <img src={url} alt={t('Photo from {0}', fmtDate(p.d))} /> : <div className={'tr-ph-wait ' + stylex.props(styles.trPhWait).className} />}
      <figcaption>
        <span>{fmtDate(p.d)}</span>
        <button className="tr-x" onClick={onClose} aria-label={t('Close')}>
          <Icon name="xmark" />
        </button>
      </figcaption>
    </figure>
  )
}

/** `photos` is the projection's { count, last, items }; `memberId` null means "it's me". */
export default function TrainerPhotos({
  photos,
  memberId = null,
}: {
  photos?: Photos | null
  memberId?: string | null
}) {
  const [shown, setShown] = useState(PAGE)
  const [open, setOpen] = useState<Photo | null>(null)
  const items = photos?.items || []
  return (
    <div className="tr-card">
      <div className="tr-card-t">
        {t('Progress photos')}
        {photos && photos.count > 0 && <span className={'tr-ph-n ' + stylex.props(styles.trPhN).className}> {photos.count}</span>}
      </div>
      {!items.length && <p className="tr-empty">{t('No progress photos yet.')}</p>}
      {open && <Big p={open} memberId={memberId} onClose={() => setOpen(null)} />}
      {items.length > 0 && (
        <div className={'tr-ph-grid ' + stylex.props(styles.trPhGrid).className}>
          {items.slice(0, shown).map((p) => (
            <Thumb key={p.hash} p={p} memberId={memberId} onOpen={setOpen} />
          ))}
        </div>
      )}
      {items.length > shown && (
        <div className="tr-wo-a">
          <Button size="sm" onClick={() => setShown(shown + PAGE)}>
            {t('Show more')}
          </Button>
        </div>
      )}
      {photos && photos.count > items.length && items.length <= shown && (
        <p className="tr-tile-s">{t('The newest {0} are here.', items.length)}</p>
      )}
    </div>
  )
}
