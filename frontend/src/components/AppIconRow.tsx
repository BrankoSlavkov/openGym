import * as stylex from '@stylexjs/stylex'
import { styles } from './AppIconRow.styles.ts'
import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import { t } from '../lib/i18n.ts'
import { appIconState, setAppIcon } from '../lib/app-icon.ts'
import { APP_ICON_VARIANTS } from '../lib/app-icon-variants.ts'
import { useUI } from '../store/useUI.ts'
import Icon from './Icon.tsx'

/* Settings → Look & Home → App icon: the icon on this phone's home screen. The phone keeps the
   choice (lib/app-icon.ts), so it is asked here and never synced. In a browser, or on a phone that
   cannot switch icons, the row is not there at all. */
export default function AppIconRow() {
  const [state, setState] = useState<{ name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    appIconState().then((s) => {
      if (live) setState(s)
    })
    return () => {
      live = false
    }
  }, [])
  if (!state) return null

  const pick = async (id: string) => {
    if (busy || id === state.name) return
    setBusy(true)
    try {
      const r = await setAppIcon(id)
      setState({ name: r.name })
      if (r.later) useUI.getState().toast(t('New icon on its way. It shows up once you leave the app.'))
    } catch (e) {
      useUI.getState().toast(t('The icon could not be changed.'))
    } finally {
      setBusy(false)
    }
  }
  const current = APP_ICON_VARIANTS.find((v) => v.id === state.name) || APP_ICON_VARIANTS[0]!

  return (
    <div className={'lrow app-icon-row ' + stylex.props(styles.row).className}>
      <span className="lrow-i" style={{ '--tint': 'var(--indigo)' } as CSSProperties}>
        <Icon name="grid" />
      </span>
      <span className="lrow-m">
        <span className="lrow-t">{t('App icon')}</span>
        <span className="lrow-s">{t('Just for this phone. Some home screens take a moment to catch up.')}</span>
      </span>
      <span className="lrow-v">{t(current.name)}</span>
      <div {...stylex.props(styles.grid)} role="radiogroup" aria-label={t('App icon')}>
        {APP_ICON_VARIANTS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="radio"
            aria-checked={v.id === state.name}
            disabled={busy}
            {...stylex.props(styles.button, v.id === state.name && styles.selected)}
            onClick={() => pick(v.id)}
            aria-label={t(v.name)}
          >
            <img {...stylex.props(styles.image)} src={`app-icons/${v.id}.png`} alt="" width="56" height="56" draggable="false" />
          </button>
        ))}
      </div>
    </div>
  )
}
