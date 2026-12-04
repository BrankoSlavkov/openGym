/** @jsxImportSource @solidjs/web */
// One Settings page (migration-plan.md, D4; was the page half of the React Settings.tsx): the back
// button with where it goes, the title, and the page itself, a lazy chunk. A search hit's row
// (`find`) is scrolled to and flashed once it is there (find-flash.ts), lazy pages included.
import { Errored, lazy, Loading, onSettled, untrack } from 'solid-js'
import { nav, pathBefore, historyIndex } from '../../lib/nav.ts'
import { useUI } from '../../store/useUI.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { PAGES, type PageId } from '../settings-pages.ts'
import { styles } from '../Settings.styles.ts'
import { findFlash } from './find-flash.ts'
import { SETTINGS_PAGE_VIEWS } from './settings-page-views.solid.ts'

const ScreenFailed = lazy(() => import('../../shell/ScreenFailed.solid.tsx').then((m) => ({ default: m.ScreenFailed })))

export interface SettingsPageProps {
  page: PageId
  /** A row a search hit asked for, scrolled to and flashed. */
  find: string | null
  /** The row flashed instead when `find` does not turn up. */
  via: string | null
}

export default function SettingsPage(props: SettingsPageProps) {
  // The page is fixed for this component: Settings draws a new one for another page.
  const page = untrack(() => props.page)
  const parent = PAGES[page].parent
  const up = parent ? '/settings/' + parent : '/settings'
  // The hit is the page's as it opened (read here: a prop read first inside onSettled would make a memo there).
  const find = untrack(() => props.find)
  const via = untrack(() => props.via)
  let body: HTMLDivElement | undefined
  onSettled(() => {
    if (!find || !body) return
    return findFlash(body, find, via, (msg) => useUI.getState().toast(msg))
  })
  // Back the way you came when there is a way (the browser's back and this button
  // do the same); a page opened from a link with nothing behind it goes up to its parent.
  const back = () => {
    if (historyIndex() > 0) nav(-1)
    else nav(up, { replace: true })
  }
  const View = SETTINGS_PAGE_VIEWS[page]
  return (
    <div class="narrow" ref={(el) => (body = el)}>
      <div {...sx('sp-nav', styles.spNav)}>
        {/* Named by what it says ("Settings", "Workout"), so a voice command for the visible
            word finds it; the chevron is hidden from assistive tech. */}
        <button
          class="sp-back"
          data-tour="sp-back"
          data-back={(historyIndex() > 0 ? pathBefore() : null) || up}
          onClick={back}
        >
          <Icon name="chevronLeft" />
          <span>{parent ? PAGES[parent].title : 'Settings'}</span>
        </button>
        <h1 {...sx('sp-title', styles.spTitle)}>{PAGES[page].title}</h1>
      </div>
      {/* A page that throws is caught here, under its own back button. */}
      <Errored
        fallback={(err) => (
          <Loading fallback={null}>
            <ScreenFailed error={err()} />
          </Loading>
        )}
      >
        <Loading fallback={null}>
          <View />
        </Loading>
      </Errored>
    </div>
  )
}
