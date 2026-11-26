// "Share with a friend" (v1.4.4): a routine, or a finished workout as one, goes out as a link
// (lib/routine-link.ts) through the browser's share sheet, and a link that comes back in opens a
// preview with "Add to my routines". The routine rides in the link's fragment, so no server ever
// sees it; a routine too big for a link goes as a plan file instead.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, exerciseNameText, exCount } from '../lib/format.ts'
import { EXIDX } from '../lib/exercises.ts'
import { exLine } from '../lib/history.ts'
import { speedUnitOf } from '../lib/speed.ts'
import { nav } from '../lib/nav.ts'

import { copyText } from '../lib/clipboard.ts'
import { buildPlanBundle } from '../lib/plan-share.ts'
import {
  routineLink,
  routinePayloadFromUrl,
  decodePayload,
  readRoutineBundle,
  importRoutineLink,
  FROM_MAX,
} from '../lib/routine-link.ts'
import { libraryLinkFromUrl, type LibraryLink } from '../lib/library-link.ts'
import type { AppState, Routine } from '../lib/domain-types.ts'
import { openLibraryLink } from './LibraryLink.solid.ts'
import { Button, Switch } from './ui.tsx'
import Icon from './Icon.tsx'

const ui = () => useUI.getState()
const toast = (m: string) => ui().toast(m)

/* ------------------------------- sending ------------------------------- */

const isDismissed = (e: unknown) => e instanceof Error && (e.name === 'AbortError' || /cancel/i.test(e.message))

// The browser's share sheet where it has one, else the clipboard.
async function shareLink(url: string, text: string, title: string) {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url })
      return
    } catch (e) {
      if (isDismissed(e)) return
    }
  }
  toast((await copyText(text + '\n' + url)) ? 'Link copied. Paste it to a friend.' : url)
}

// Too long for a link: the routine alone as a plan file, the way the Plan menu exports one.
async function shareAsPlanFile(st: AppState, routine: Routine) {
  const bundle = buildPlanBundle({ ...st, routines: [routine], week: {}, programmes: {} }, routine.name || '')
  const json = JSON.stringify(bundle, null, 2)
  const name = 'opengym-routine-' + todayISO() + '.json'

  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function ShareRoutine({ routine, close }: { routine: Routine; close: () => void }) {
  const st = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const [weights, setWeights] = useState(false)
  const [named, setNamed] = useState(false)
  const [from, setFrom] = useState(user?.name || '')
  const [busy, setBusy] = useState(false)
  const name = routine.name || 'Routine'
  const go = async () => {
    setBusy(true)
    try {
      const link = await routineLink(st, routine, { weights, from: named ? from : '' })
      close()
      if ('tooLong' in link) {
        toast('That one’s too big for a link, so it goes as a plan file.')
        await shareAsPlanFile(st, routine)
        return
      }
      await shareLink(link.url, `Here’s my ${name} on openGym 💪`, name)
    } catch {
      setBusy(false)
      toast('Couldn’t make a link for this one.')
    }
  }
  return (
    <>
      <h3>Share with a friend</h3>
      <div className="dim small" style={{ marginBottom: 14, lineHeight: 1.4 }}>
        {`A link to “${name}”. Your friend taps it and adds it to their own openGym. The routine rides inside the link, no server in between.`}
      </div>
      <div className="row between" style={{ padding: '10px 2px', borderTop: '1px solid var(--sep)', gap: 12 }}>
        <div>
          <div className="tt" style={{ fontSize: 'var(--fs-subhead)' }}>
            Include my weights
          </div>
          <div className="small dim">Off: just sets, reps and rest. They pick their own weights.</div>
        </div>
        <Switch checked={weights} onChange={setWeights} aria-label="Include my weights" />
      </div>
      <div
        className="row between"
        style={{
          padding: '10px 2px',
          borderTop: '1px solid var(--sep)',
          borderBottom: named ? 'none' : '1px solid var(--sep)',
          gap: 12,
        }}
      >
        <div>
          <div className="tt" style={{ fontSize: 'var(--fs-subhead)' }}>
            Your name
          </div>
          <div className="small dim">So they know who it’s from.</div>
        </div>
        <Switch checked={named} onChange={setNamed} aria-label="Your name" />
      </div>
      {named && (
        <input
          className="input"
          style={{ margin: '4px 0 12px' }}
          maxLength={FROM_MAX}
          value={from}
          placeholder="Your name"
          aria-label="Your name"
          onChange={(e) => setFrom(e.target.value)}
        />
      )}
      <div style={{ height: 14 }} />
      <Button variant="primary" icon="share" disabled={busy} onClick={go}>
        Share link
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

/** The share sheet for a routine ({ name, ex: [...] }, saved or built from a workout). */
export const shareRoutineSheet = (routine: Routine) =>
  ui().openSheet((close) => <ShareRoutine routine={routine} close={close} />)

/* ------------------------------- receiving ------------------------------- */

function RoutinePreview({ parsed, close }: { parsed: ReturnType<typeof readRoutineBundle>; close: () => void }) {
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const r = parsed.routines[0]
  const custom = new Map((parsed.customEx || []).map((c) => [c.id, c]))
  // A friend's own exercise reads exactly as they typed it ("am Turm"); catalogue names arrive
  // cased from exerciseNameText, so the row needs no capitalize of its own (1.4.5 UX round, P10).
  const nameOf = (id: string) => {
    const own = custom.get(id)
    return own ? own.n || id : exerciseNameText(EXIDX[id] || { id, n: id })
  }
  const speedUnit = speedUnitOf(st)
  const add = () => {
    let id: string | undefined
    update((s) => {
      id = importRoutineLink(s, parsed)
    })
    close()
    toast('Added to your routines')
    if (id) nav('/plan/r/' + id)
  }
  return (
    <>
      <h3>{r.name || 'Shared routine'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {parsed.from ? `From ${parsed.from}` + ' · ' : ''}
        {exCount(r.ex.length)}
      </div>
      <div className="list" style={{ marginBottom: 12 }}>
        {r.ex.map((e, i) => (
          <div key={i} className="item">
            <div className="grow">
              <div className="tt">
                {nameOf(e.id)}
                {e.sg && r.ex[i + 1]?.sg === e.sg ? (
                  <Icon name="link" style={{ fontSize: 'var(--fs-caption)', marginInlineStart: 6, opacity: 0.6 }} />
                ) : null}
              </div>
              <div className="ss">{exLine(e, parsed.unit, speedUnit)}</div>
            </div>
          </div>
        ))}
      </div>
      {parsed.dropped > 0 && (
        <div className="small" style={{ color: 'var(--gold-ink)', marginBottom: 12, lineHeight: 1.4 }}>
          {parsed.dropped === 1
            ? `${parsed.dropped} exercise in the file isn’t in your library and was left out.`
            : `${parsed.dropped} exercises in the file aren’t in your library and were left out.`}
        </div>
      )}
      <div className="dim small" style={{ marginBottom: 14, lineHeight: 1.4 }}>
        Added as a new routine. Nothing you already have is touched.
      </div>
      <Button variant="primary" icon="plus" onClick={add}>
        Add to my routines
      </Button>
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

const LINK_ERRORS = {
  'too-new': () => 'This link is from a newer openGym. Update the app to open it.',
  'no-inflate': () => 'This browser can’t open this link. Try it in the openGym app.',
  empty: () => 'Nothing in this routine works here, sorry.',
}

let lastOpened: { payload: string | null; at: number } = { payload: null, at: 0 }

/** Opens the preview for a link's payload (or says why not). Resolves true when it opened. */
export async function openRoutinePayload(payload: string | null | undefined, now = Date.now()) {
  if (!payload) return false
  // Ignore closely repeated openings of the same link.
  if (lastOpened.payload === payload && now - lastOpened.at < 5000) return false
  lastOpened = { payload, at: now }
  try {
    const data = await decodePayload(payload)
    const parsed = readRoutineBundle(data, useStore.getState().S.unit || 'kg')
    ui().openSheet((close) => <RoutinePreview parsed={parsed} close={close} />)
    return true
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? e.code : null
    toast(code === 'too-new' || code === 'no-inflate' || code === 'empty'
      ? LINK_ERRORS[code]()
      : 'This routine link is broken or cut off.')
    return false
  }
}

// A web app opened at <server>/#/r/<payload> (the website's "Open in the web app"): read before
// the router turns the unknown route into /home, and the address put back on the plan.
const BOOT = (() => {
  try {
    const p = routinePayloadFromUrl(globalThis.location?.href || '')
    if (p && globalThis.location.hash.startsWith('#/r/'))
      history.replaceState(history.state, '', location.pathname + location.search + '#/plan')
    return p ? { payload: p } : null
  } catch {
    return null
  }
})()

/** What an incoming link asks for: a friend's routine ({ payload }), a library one ({ link }), or null. */
type Incoming = { payload: string } | { link: LibraryLink }
export function incomingLink(url: unknown, indexAddress: string | null = null): Incoming | null {
  const payload = routinePayloadFromUrl(url)
  if (payload) return { payload }
  const link = libraryLinkFromUrl(url, indexAddress)
  return link ? { link } : null
}
const openIncoming = (item: Incoming) => ('payload' in item ? openRoutinePayload(item.payload) : openLibraryLink(item.link))

/**
 * Listens for routine links for the whole app: the one the web app opened with, a later
 * #/r/... in the address bar, and https://opengym.ch/r#...
 * plus a whole library routine, https://opengym.ch/routines/<slug>/ (lib/library-link.js).
 * One that arrives before the app is set up waits until it is.
 */
export function useRoutineLinks(ready: boolean) {
  const readyRef = useRef(ready)
  const pending = useRef<Incoming | null>(BOOT)
  readyRef.current = ready
  useEffect(() => {
    const take = (item: Incoming) => {
      if (readyRef.current) void openIncoming(item)
      else pending.current = item
    }
    const got = (url: string) => {
      const item = incomingLink(url)
      if (item) {
        take(item)
        return 'payload' in item
      }
      return false
    }
    const onHash = () => {
      if (got(location.href)) {
        try {
          history.replaceState(history.state, '', location.pathname + location.search + '#/plan')
        } catch {
          /* fine */
        }
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!ready || !pending.current) return
    const item = pending.current
    pending.current = null
    setTimeout(() => openIncoming(item), 0)
  }, [ready])
}

export function _resetRoutineLinksForTests() {
  lastOpened = { payload: null, at: 0 }
}
