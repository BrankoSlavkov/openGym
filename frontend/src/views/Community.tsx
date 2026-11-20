// Community (docs/dev/SHARED-LIBRARY-API.md): what people on this server chose to share, one tab per
// kind, with search, New / Popular, a preview and one tap to take a copy. Every card says who
// shared it and when, always. Sharing one of your own things goes through a consent per item.
// Only a signed-in profile on a server with LIBRARY=on sees any of this (lib/shared-api.ts
// libraryOn); guests and phones on their own get a friendly line instead.
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { ListSharedType, type ListSharedSort, type SharedItem } from '../generated/models/index.ts'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, isoOf, exCount } from '../lib/format.ts'
import {
  libraryOf,
  libraryOn,
  listShared,
  getShared,
  publishShared,
  editShared,
  withdrawShared,
  importShared,
  reportShared,
  sharedMediaBlob,
  libraryConsentWords,
  REPORT_REASONS,
  reasonLabel,
  sharedError,
} from '../lib/shared-api.ts'
import {
  TYPE,
  browseTypes,
  ownItems,
  applyImport,
  importedRefs,
  cardLine,
  bylineOf,
  hasCopy,
  newerThanCopy,
  typeWords,
  type OwnItem,
} from '../lib/shared-items.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { exOr } from '../lib/exercises.ts'
import { initialOf } from '../lib/avatar.ts'
import { Button, SearchField, Segmented, Check, TextField, TextArea } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'
import { confirmSheet } from '../sheets.tsx'
import { useRevealActiveChip } from '../lib/use-sheet-keyboard.ts'
import { pathBefore, historyIndex } from '../lib/nav.ts'
import * as stylex from '@stylexjs/stylex'
import { sx } from '../lib/sx.ts'
import { styles as x, statusStyle } from './Community.styles.ts'

const day = (ms?: number) => fmtDate(isoOf(new Date(ms || 0)))

/* ---------------------------------------------------------------- what the server sends */

// A file in a shared payload (a MediaRef as the uploader's device made it).
type SharedFile = { hash: string; size?: number; kind?: string; poster?: SharedFile | null }
type Glyph = { v: string; c?: string }
// A payload, per kind (lib/shared-items.ts builds them; the server keeps them as sent).
type SharedPayload = {
  m?: SharedFile
  media?: SharedFile | SharedFile[]
  flame?: Glyph | null
  freeze?: Glyph | null
  accent?: string
  exId?: string
  exName?: string
  text?: string
  ex?: { bp?: string; eq?: string; desc?: string }
  bundle?: { routines?: SharedRoutine[] }
  fields?: { name?: string; unit?: string }[]
  profile?: { equipment?: string[] }
}
type SharedRoutine = { name?: string; ex?: unknown; n?: number }
// The generated client types payloads and summaries as loose records: read them as sent.
const payloadOf = (item: SharedItem) => (item.payload ?? {}) as SharedPayload
const summaryRoutines = (item: SharedItem) => {
  const rs = item.summary?.routines
  return Array.isArray(rs) ? (rs as SharedRoutine[]) : null
}
const oneFile = (m: SharedPayload['media']) => (m && !Array.isArray(m) ? m : null)
const files = (m: SharedPayload['media']) => (Array.isArray(m) ? m : [])

// A kind's tab: its icon, tint, and whether a copy can be taken.
type TypeMeta = { id?: string; icon?: string; tint?: string; take?: boolean; personal?: boolean }
const metaOf = (type: string | null | undefined): TypeMeta => (type ? TYPE[type] : undefined) ?? {}
const wordsOf = (type: string | null | undefined): string[] | undefined => {
  const words: Record<string, string[]> = typeWords()
  return type ? words[type] : undefined
}
const isListType = (t: string | null | undefined): t is ListSharedType => !!t && Object.hasOwn(ListSharedType, t)
const missingEx = (ex: ReturnType<typeof exOr>) => 'missing' in ex && !!ex.missing
// What a refusal or a thrown error carries, for the words (lib/shared-api.ts sharedError).
type ErrorFields = { code?: string; message?: string; body?: { maxMB?: number; maxSec?: number } }
const errorOf = (e: unknown): ErrorFields | null => (e != null && typeof e === 'object' ? e : null)
// The consent text the library shares under (config.shared.consent).
type LibraryConsent = { v?: number; hash?: string; text?: string }
const consentOf = (lib: ReturnType<typeof libraryOf>): LibraryConsent | null => {
  const c = lib?.consent
  return c != null && typeof c === 'object' ? c : null
}
const serverName = () => {
  const base = typeof location !== 'undefined' ? location.origin : ''
  try {
    return new URL(base).host
  } catch {
    return base || 'this server'
  }
}

/* ---------------------------------------------------------------- media */

// Object URLs of shared files, kept for the page's life: a list scrolls back and forth, and a
// profile picture repeats on every card that person shared.
const blobs = new Map<string, string>()
function useSharedFile(hash: string | null | undefined, size?: number) {
  const [url, setUrl] = useState<string | null>(() => (hash ? (blobs.get(hash) ?? null) : null))
  useEffect(() => {
    if (!hash) return
    const known = blobs.get(hash)
    if (known) {
      setUrl(known)
      return
    }
    let live = true
    sharedMediaBlob(hash, size)
      .then((b) => {
        const u = URL.createObjectURL(b)
        blobs.set(hash, u)
        if (live) setUrl(u)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [hash, size])
  return url
}

// A person's mark: their shared picture, or their initial on a colour of their own.
const TINTS = [
  'var(--blue)',
  'var(--purple)',
  'var(--teal)',
  'var(--orange)',
  'var(--pink)',
  'var(--indigo)',
  'var(--green)',
]
const tintOf = (name: string | null | undefined) =>
  TINTS[Array.from(String(name || '?')).reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) >>> 0, 7) % TINTS.length]
function Face({ by, size = 22 }: { by?: { name?: string | null; avatar?: string | null } | null; size?: number }) {
  const url = useSharedFile(by?.avatar || null)
  return (
    <span
      {...sx(null, x.face)}
      style={{ width: size, height: size, background: url ? 'none' : tintOf(by?.name) }}
      aria-hidden="true"
    >
      {url ? <img {...sx(null, x.faceImg)} src={url} alt="" /> : initialOf(by?.name || '?')}
    </span>
  )
}
// The byline. Not optional anywhere: who shared it and when.
function Byline({ item }: { item: SharedItem }) {
  return (
    <span {...sx('com-by', x.by)}>
      <Face by={item.by} />
      <span {...sx(null, x.byText)}>{bylineOf(item, day)}</span>
    </span>
  )
}

function PlayButton({ hash, size }: { hash: string; size?: number }) {
  const url = useSharedFile(hash, size)
  const [on, setOn] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => audio.current?.pause(), [])
  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (!url) return
    if (on) {
      audio.current?.pause()
      setOn(false)
      return
    }
    const a = audio.current || (audio.current = new Audio(url))
    a.currentTime = 0
    a.onended = () => setOn(false)
    a.play()
      .then(() => setOn(true))
      .catch(() => setOn(false))
  }
  return (
    <button
      type="button"
      {...sx(null, x.play, on && x.playing)}
      onClick={toggle}
      disabled={!url}
      aria-label={on ? 'Stop' : 'Play'}
      aria-pressed={on}
    >
      <Icon name={on ? 'pause' : 'play'} />
    </button>
  )
}

function Preview({ item, big = false }: { item: SharedItem; big?: boolean }) {
  const p = payloadOf(item)
  const meta = metaOf(item.type)
  if (item.type === 'sound' && p.m)
    return (
      <div {...sx(null, x.pre, x.preSound)}>
        <PlayButton hash={p.m.hash} size={p.m.size} />
      </div>
    )
  const exMedia = oneFile(p.media),
    first = files(p.media)[0]
  const still =
    item.type === 'exercise'
      ? exMedia?.poster || (exMedia?.kind !== 'video' ? exMedia : null)
      : item.type === 'photo' || item.type === 'progress' || item.type === 'formvideo'
        ? first?.poster || (first?.kind !== 'video' ? first : null)
        : null
  if (still)
    return (
      <div {...sx(null, x.pre, big && x.preBig)}>
        <Pic hash={still.hash} size={still.size} />
      </div>
    )
  if (item.type === 'look') {
    const f = p.flame,
      z = p.freeze
    return (
      <div {...sx(null, x.pre, x.preLook, big && x.preBig)} style={{ '--look': f?.c || 'var(--orange)' }}>
        {f ? (
          /^[A-Za-z]/.test(f.v) ? (
            <Icon name={f.v} style={{ color: f.c }} />
          ) : (
            <span {...sx(null, x.emoji)}>{f.v}</span>
          )
        ) : null}
        {z ? (
          /^[A-Za-z]/.test(z.v) ? (
            <Icon name={z.v} style={{ color: z.c }} />
          ) : (
            <span {...sx(null, x.emoji)}>{z.v}</span>
          )
        ) : null}
        {!f && !z && (
          <span
            {...sx(null, x.swatch)}
            style={{ background: p.accent && p.accent.startsWith('#') ? p.accent : 'var(--acc)' }}
          />
        )}
      </div>
    )
  }
  return (
    <div {...sx(null, x.pre, big && x.preBig)} style={{ color: meta.tint }}>
      <Icon name={meta.icon || 'star'} />
    </div>
  )
}
function Pic({ hash, size }: { hash: string; size?: number }) {
  const url = useSharedFile(hash, size)
  return url ? <img {...sx(null, x.picImg)} src={url} alt="" loading="lazy" /> : <span {...sx(null, x.picWait)} />
}

/* ---------------------------------------------------------------- the screen */

export default function Community() {
  const nav = useNavigate()
  const config = useStore((s) => s.config)
  const user = useStore((s) => s.user)
  const lib = libraryOf(config)
  const on = libraryOn(config, user)
  const tabs = browseTypes(lib)
  const [type, setType] = useState<string>(() => tabs[0]?.id || 'exercise')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<ListSharedSort>('new')
  const [mine, setMine] = useState(false)
  const [state, setState] = useState<{ items: SharedItem[]; next: string | null; loading: boolean; error: string }>({
    items: [],
    next: null,
    loading: true,
    error: '',
  })
  const seq = useRef(0)
  // The chosen kind scrolls into view on a phone, like the body parts in Exercises.
  const tabsRef = useRef<HTMLDivElement>(null)
  useRevealActiveChip(tabsRef, type)

  const load = useCallback(
    (more = false) => {
      if (!on) return
      const n = ++seq.current
      setState((s) => ({ ...s, loading: true, error: '', ...(more ? {} : { items: [] }) }))
      // English, unless you are looking at your own.
      const lang = mine ? '' : 'en'
      listShared({
        type: isListType(type) ? type : undefined,
        q,
        sort,
        lang,
        mine,
        cursor: more ? (state.next ?? undefined) : undefined,
      })
        .then((r) => {
          if (n === seq.current)
            setState((s) => ({
              items: more ? [...s.items, ...(r.items || [])] : r.items || [],
              next: r.next ?? null,
              loading: false,
              error: '',
            }))
        })
        .catch((e) => {
          if (n === seq.current) setState((s) => ({ ...s, loading: false, error: sharedError(errorOf(e)) }))
        })
    },
    [on, type, q, sort, mine, state.next],
  )
  // A beat after typing stops, not on every key.
  useEffect(() => {
    const tm = setTimeout(() => load(false), q ? 250 : 0)
    return () => clearTimeout(tm)
  }, [type, q, sort, mine, on]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!on) {
    return (
      <div {...sx(null, x.page)}>
        <div className="hdr">
          <div>
            <h1>Community</h1>
          </div>
        </div>
        <div {...sx('empty', x.empty)}>
          <div className="ico">
            <Icon name="globe" />
          </div>
          <p {...sx(null, x.emptyText)}>
            {user && !user.guest
              ? 'This server has no community library.'
              : 'Sharing works once you are connected to a server.'}
          </p>
          <Button size="sm" variant="tinted" onClick={() => nav('/settings')}>
            Settings
          </Button>
        </div>
      </div>
    )
  }

  const meta = metaOf(type)
  const open = (item: SharedItem) =>
    useUI.getState().openSheet((close) => <ItemSheet item={item} close={close} onChanged={() => load(false)} />)
  const share = () =>
    useUI.getState().openSheet((close) => (
      <ShareSheet
        type={type}
        close={close}
        onShared={() => {
          setMine(true)
          load(false)
        }}
      />
    ))

  return (
    <div {...sx(null, x.page)}>
      <div {...sx('hdr', x.hdr)}>
        {historyIndex() > 0 && (
          <button
            type="button"
            {...sx('iconbtn', x.back)}
            data-back={pathBefore() || '/library'}
            onClick={() => nav(-1)}
            aria-label="Back"
          >
            <Icon name="chevronLeft" />
          </button>
        )}
        <div className="grow">
          <h1>Community</h1>
          <div {...sx('sub', x.sub)}>{`Shared by people on ${serverName()}. Take a copy, it is yours.`}</div>
        </div>
        <Button size="sm" variant="tinted" icon="plus" onClick={share}>
          Share yours
        </Button>
      </div>
      <AvatarShareRow lib={lib} />
      <div {...sx('chips', x.tabs)} role="tablist" aria-label="Kinds" ref={tabsRef}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={type === tab.id}
            className={'chip nocap ichip' + (type === tab.id ? ' on' : '')}
            onClick={() => setType(tab.id)}
          >
            <Icon name={tab.icon} {...sx(null, x.tabIcon)} />
            {wordsOf(tab.id)?.[0]}
          </button>
        ))}
      </div>
      <div {...sx(null, x.tools)}>
        <SearchField
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onClear={() => setQ('')}
          placeholder={`Search ${(wordsOf(type)?.[0] || '').toLowerCase()}`}
          aria-label="Search"
        />
        <div {...sx(null, x.sortRow)}>
          <Segmented
            {...sx(null, x.sort)}
            value={sort}
            onChange={setSort}
            options={[
              { value: 'new', label: 'New' },
              { value: 'popular', label: 'Popular' },
            ]}
          />
          <button
            type="button"
            {...sx(['chip nocap', mine && 'on'], x.sortChip)}
            aria-pressed={mine}
            onClick={() => setMine((v) => !v)}
          >
            Yours
          </button>
        </div>
      </div>
      {state.error && (
        <p className="intg-problem" role="alert">
          {state.error}
        </p>
      )}
      <div {...sx(null, x.list)} aria-busy={state.loading}>
        {state.items.map((item) => (
          <Card key={item.id} item={item} onOpen={() => open(item)} onChanged={() => load(false)} />
        ))}
      </div>
      {state.loading && !state.items.length && (
        <div {...sx(null, x.skel)} aria-hidden="true">
          <span {...sx(null, x.skelRow)} />
          <span {...sx(null, x.skelRow)} />
          <span {...sx(null, x.skelRow)} />
        </div>
      )}
      {!state.loading && !state.items.length && !state.error && (
        <div {...sx('empty', x.empty)}>
          <div className="ico" style={{ color: meta.tint }}>
            <Icon name={meta.icon || 'globe'} />
          </div>
          <p {...sx(null, x.emptyText)}>
            {q
              ? 'Nothing matches that. Try fewer words.'
              : mine
                ? 'You have not shared any of these yet.'
                : 'Nothing here yet. Be the first to share something.'}
          </p>
          {!q && (
            <Button size="sm" variant="tinted" icon="plus" onClick={share}>
              Share yours
            </Button>
          )}
        </div>
      )}
      {state.next && (
        <>
          <div {...sx(null, x.spacer)} />
          <Button onClick={() => load(true)} disabled={state.loading}>
            Show more
          </Button>
        </>
      )}
      <p {...sx('small dim', x.foot)}>Spotted something that does not belong here? Open it and tap Report.</p>
    </div>
  )
}

const STATUS: Record<string, () => string> = {
  pending: () => 'Waiting for a look',
  hidden: () => 'Hidden by an admin',
  withdrawn: () => 'Not shared any more',
  removed: () => 'Removed by an admin',
}

function Card({ item, onOpen, onChanged }: { item: SharedItem; onOpen: () => void; onChanged: () => void }) {
  const meta = metaOf(item.type)
  const taken = useStore((s) => hasCopy(s.S, item))
  const newer = useStore((s) => newerThanCopy(s.S, item))
  const line = item.type === 'tip' ? tipLine(item) : cardLine(item)
  return (
    <div {...sx('com-card tap-host', x.card)}>
      <Preview item={item} />
      <button type="button" {...sx('tap-main', x.main, stylex.defaultMarker())} aria-haspopup="dialog" onClick={onOpen}>
        <span {...sx(null, x.title)}>{item.title}</span>
        {line && (
          <span {...sx(null, x.line, (item.type === 'exercise' || item.type === 'tip') && x.capitalize)}>{line}</span>
        )}
        <Byline item={item} />
      </button>
      <div {...sx(null, x.side)}>
        {item.mine && item.status !== 'live' ? (
          <span {...sx('tag', x.status, statusStyle(item.status ?? ''))}>{(item.status && STATUS[item.status]?.()) || item.status}</span>
        ) : item.mine ? (
          <span className="tag acc">Yours</span>
        ) : newer ? (
          <span className="tag acc">New version</span>
        ) : taken ? (
          <span className="tag">
            <Icon name="check" />
            In yours
          </span>
        ) : meta.take ? (
          <TakeButton item={item} onDone={onChanged} compact />
        ) : null}
        {(item.stats?.imports ?? 0) > 0 && (
          <span {...sx('small dim', x.count)} aria-label={`Taken ${item.stats?.imports} times`}>
            {`${item.stats?.imports}× taken`}
          </span>
        )}
      </div>
    </div>
  )
}
function tipLine(item: SharedItem) {
  const p = payloadOf(item)
  const ex = p.exId ? exOr(p.exId) : null
  return ex && !missingEx(ex) ? exerciseNameFor(ex) : p.exName || ''
}

/* ---------------------------------------------------------------- taking a copy */

async function fetchRefs(res: unknown) {
  // The files are in your own folder on the server now; pull them onto this device too.
  try {
    const { fetchToStore } = await import('../lib/media-sync.ts')
    await Promise.allSettled(importedRefs(res).flatMap((r) => (r.hash ? [fetchToStore(r.hash, { size: r.size })] : [])))
  } catch {
    /* the media sync fetches them on its own later */
  }
}
function useTake(item: SharedItem, onDone?: () => void): [boolean, () => void] {
  const [busy, setBusy] = useState(false)
  const take = () => {
    const toast = useUI.getState().toast
    setBusy(true)
    importShared(item.id ?? '')
      .then((res) => {
        let msg = ''
        try {
          useStore.getState().update((s) => {
            msg = applyImport(s, res)
          })
        } catch (e) {
          setBusy(false)
          toast(e instanceof Error ? e.message : String(e))
          return
        }
        void fetchRefs(res)
        setBusy(false)
        toast(msg)
        onDone?.()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharedError(errorOf(e)))
      })
  }
  return [busy, take]
}
function TakeButton({ item, onDone, compact }: { item: SharedItem; onDone?: () => void; compact?: boolean }) {
  const [busy, take] = useTake(item, onDone)
  if (item.type === 'tip') return null
  return (
    <Button
      size="sm"
      variant={compact ? 'tinted' : 'primary'}
      disabled={busy}
      onClick={(e) => {
        e.stopPropagation?.()
        take()
      }}
      aria-label={compact ? `Take a copy of ${item.title}` : undefined}
    >
      {busy ? 'Taking…' : compact ? 'Get' : 'Take a copy'}
    </Button>
  )
}

/* ---------------------------------------------------------------- one item */

function ItemSheet({ item: first, close, onChanged }: { item: SharedItem; close: () => void; onChanged?: () => void }) {
  const [item, setItem] = useState<SharedItem>(first)
  const S = useStore((s) => s.S)
  const toast = useUI((s) => s.toast)
  const meta = metaOf(item.type)
  useEffect(() => {
    if (!first.id) return
    getShared(first.id)
      .then((r) => {
        if (r.item) setItem(r.item)
      })
      .catch(() => {})
  }, [first.id])
  const p = item.payload || {}
  const [busy, take] = useTake(item, () => {
    close()
    onChanged?.()
  })
  const own = item.mine && item.src ? ownItems(S, item.type ?? '').find((x) => x.src === item.src) : null
  const newer = newerThanCopy(S, item)
  const changed = own && JSON.stringify(own.payload) !== JSON.stringify(p)
  const stop = () =>
    confirmSheet({
      title: 'Stop sharing?',
      message: 'People who already took it keep their copy.',
      confirmText: 'Stop sharing',
      onConfirm: () =>
        withdrawShared(item.id ?? '')
          .then(() => {
            toast('Not shared any more.')
            close()
            onChanged?.()
          })
          .catch((e) => toast(sharedError(errorOf(e)))),
    })
  const update = () => {
    if (!own) return
    return editShared(item.id ?? '', item.rev ?? 0, { payload: own.payload })
      .then((r) => {
        toast(r.status === 'pending' ? 'On its way. An admin will have a quick look.' : 'New version shared.')
        if (r.item) setItem(r.item)
        onChanged?.()
      })
      .catch((e) => toast(sharedError(errorOf(e))))
  }
  const asNote = () => {
    const toastFn = useUI.getState().toast
    importShared(item.id ?? '')
      .then((res) => {
        let msg = ''
        useStore.getState().update((s) => {
          msg = applyImport(s, res)
        })
        toastFn(msg)
        close()
      })
      .catch((e) => toastFn(sharedError(errorOf(e))))
  }
  return (
    <div {...sx(null, x.sheet)}>
      <div {...sx(null, x.sheetTop)}>
        <Preview item={item} big />
        <div className="grow">
          <h3 {...sx(null, x.h3, x.sheetTitle)}>{item.title}</h3>
          <div className="small dim">
            {wordsOf(item.type)?.[1]}
            {(item.version ?? 0) > 1 ? ' · ' + `version ${item.version}` : ''}
          </div>
        </div>
      </div>
      <Byline item={item} />
      {(item.stats?.imports ?? 0) > 0 && <span {...sx('small dim', x.taken)}>{`Taken ${item.stats?.imports} times`}</span>}
      {item.mine && item.status !== 'live' && (
        <p {...sx(null, x.note, statusStyle(item.status ?? ''))}>{item.status ? STATUS[item.status]?.() : null}</p>
      )}
      {newer && (
        <p {...sx(null, x.note, x.stPending)}>
          {`${item.by?.name || 'someone who left'} shared a new version. Yours stays as it is; take the new one as another copy if you like.`}
        </p>
      )}
      {item.desc && <p {...sx(null, x.desc)}>{item.desc}</p>}
      <Detail item={item} />
      <div {...sx(null, x.actions)}>
        {item.mine ? (
          <>
            {changed && item.status !== 'withdrawn' && item.status !== 'removed' && (
              <Button variant="primary" onClick={update}>
                Share the new version
              </Button>
            )}
            {item.status !== 'withdrawn' && item.status !== 'removed' && <Button onClick={stop}>Stop sharing</Button>}
          </>
        ) : meta.take ? (
          item.type === 'tip' ? (
            <Button variant="primary" onClick={asNote}>
              Add to my note
            </Button>
          ) : (
            <Button variant="primary" disabled={busy} onClick={take}>
              {busy ? 'Taking…' : 'Take a copy'}
            </Button>
          )
        ) : (
          <p className="small dim">Just to look at. Please do not save other people’s photos.</p>
        )}
        {!item.mine && (
          <Button
            variant="ghost"
            className="dim"
            icon="flag"
            onClick={() =>
              useUI.getState().openSheet((c) => (
                <ReportSheet
                  item={item}
                  close={() => {
                    c()
                  }}
                />
              ))
            }
          >
            Report
          </Button>
        )}
      </div>
    </div>
  )
}

function Detail({ item }: { item: SharedItem }) {
  const p = payloadOf(item)
  switch (item.type) {
    case 'plan': {
      const rs = p.bundle?.routines || summaryRoutines(item) || []
      return (
        <ul {...sx(null, x.detail)}>
          {rs.slice(0, 12).map((r, i) => (
            <li key={i} {...sx(null, x.detailRow)}>
              <Icon name="calendar" {...sx(null, x.detailIcon)} />
              <span className="grow">{r.name || 'Routine'}</span>
              <span className="small dim">{exCount(Array.isArray(r.ex) ? r.ex.length : r.n || 0)}</span>
            </li>
          ))}
        </ul>
      )
    }
    case 'exercise': {
      const ex = p.ex || {}
      const media = oneFile(p.media)
      return (
        <>
          {media?.kind === 'video' && <SharedVideo m={media} />}
          <ul {...sx(null, x.detail)}>
            {ex.bp && (
              <li {...sx(null, x.detailRow)}>
                <Icon name="figureStrength" {...sx(null, x.detailIcon)} />
                <span className="grow">Body part</span>
                <span className="capitalize">{ex.bp}</span>
              </li>
            )}
            {ex.eq && (
              <li {...sx(null, x.detailRow)}>
                <Icon name="kettlebell" {...sx(null, x.detailIcon)} />
                <span className="grow">Equipment</span>
                <span className="capitalize">{ex.eq}</span>
              </li>
            )}
          </ul>
          {ex.desc && <p {...sx(null, x.desc)}>{ex.desc}</p>}
        </>
      )
    }
    case 'tip': {
      const ex = p.exId ? exOr(p.exId) : null
      return (
        <blockquote {...sx(null, x.quote)}>
          {p.text}
          {ex && !missingEx(ex) && <cite {...sx(exerciseNameClass(ex), x.cite)}>{exerciseNameFor(ex)}</cite>}
        </blockquote>
      )
    }
    case 'measures':
      return (
        <ul {...sx(null, x.detail)}>
          {(p.fields || []).map((f, i) => (
            <li key={i} {...sx(null, x.detailRow)}>
              <Icon name="ruler" {...sx(null, x.detailIcon)} />
              <span className="grow">{f.name}</span>
              <span className="small dim">{f.unit === 'none' ? '' : f.unit}</span>
            </li>
          ))}
        </ul>
      )
    case 'equipment': {
      const kit = p.profile?.equipment || []
      return kit.length ? (
        <div className="chips wrap">
          {kit.slice(0, 40).map((k) => (
            <span key={k} {...sx('tag', x.capitalize)}>
              {k}
            </span>
          ))}
        </div>
      ) : null
    }
    case 'photo':
    case 'progress':
    case 'formvideo':
      return (
        <div {...sx(null, x.gallery)}>
          {files(p.media).map((m) =>
            m.kind === 'video' ? (
              <SharedVideo key={m.hash} m={m} />
            ) : (
              <div key={m.hash} {...sx(null, x.galPic)}>
                <Pic hash={m.hash} size={m.size} />
              </div>
            ),
          )}
        </div>
      )
  }
  return null
}
function SharedVideo({ m }: { m: SharedFile }) {
  const url = useSharedFile(m.hash, m.size)
  return url ? (
    <video {...sx(null, x.video)} src={url} controls playsInline preload="metadata" />
  ) : (
    <div {...sx(null, x.video, x.picWait)} />
  )
}

/* ---------------------------------------------------------------- reporting */

function ReportSheet({ item, close }: { item: SharedItem; close: () => void }) {
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number] | ''>('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useUI((s) => s.toast)
  const send = () => {
    if (!reason) return
    setBusy(true)
    reportShared(item.id ?? '', reason, note)
      .then(() => {
        toast('Thanks. An admin will take a look.')
        close()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharedError(errorOf(e)))
      })
  }
  return (
    <div {...sx(null, x.sheet)}>
      <h3 {...sx(null, x.h3)}>Something off?</h3>
      <p className="small dim">
        {`Tell us what is up. Only the admins see it, not ${item.by?.name || 'the person who shared it'}.`}
      </p>
      <div {...sx(null, x.reasons)} role="radiogroup" aria-label="Reason">
        {REPORT_REASONS.map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={reason === r}
            className={'chip nocap' + (reason === r ? ' on' : '')}
            onClick={() => setReason(r)}
          >
            {reasonLabel(r)}
          </button>
        ))}
      </div>
      <TextArea
        value={note}
        maxLength={300}
        rows={3}
        placeholder="A few words, if you like"
        aria-label="Note"
        onChange={(e) => setNote(e.target.value)}
      />
      <div {...sx(null, x.reportGap)} />
      <Button variant="primary" disabled={!reason || busy} onClick={send}>
        Send report
      </Button>
      <Button variant="ghost" onClick={close}>
        Cancel
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------------- sharing your own */

function ShareSheet({ type, close, onShared }: { type: string; close: () => void; onShared?: () => void }) {
  const S = useStore((s) => s.S)
  const config = useStore((s) => s.config)
  const lib = libraryOf(config)
  const tabs = browseTypes(lib)
  const [kind, setKind] = useState<string | undefined>(TYPE[type] ? type : tabs[0]?.id)
  const [shared, setShared] = useState<SharedItem[] | null>(null)
  useEffect(() => {
    let live = true
    listShared({ type: isListType(kind) ? kind : undefined, mine: true })
      .then((r) => {
        if (live) setShared(r.items ?? null)
      })
      .catch(() => live && setShared([]))
    return () => {
      live = false
    }
  }, [kind])
  const items = useMemo(() => ownItems(S, kind ?? ''), [S, kind])
  const liveSrc = new Set(
    (shared || [])
      .filter((i) => i.status !== 'withdrawn' && i.status !== 'removed')
      .map((i) => i.src)
      .filter(Boolean),
  )
  const pick = (it: OwnItem) =>
    useUI.getState().openSheet((c) => (
      <ConsentSheet
        type={kind ?? ''}
        it={it}
        close={c}
        done={() => {
          c()
          close()
          onShared?.()
        }}
      />
    ))
  const meta = metaOf(kind)
  return (
    <div {...sx(null, x.sheet)}>
      <h3 {...sx(null, x.h3)}>Share one of yours</h3>
      <p className="small dim">Nothing is shared until you pick it and say yes. You decide for each one.</p>
      <div {...sx('chips', x.tabs)}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={'chip nocap ichip' + (kind === tab.id ? ' on' : '')}
            aria-pressed={kind === tab.id}
            onClick={() => setKind(tab.id)}
          >
            <Icon name={tab.icon} {...sx(null, x.tabIcon)} />
            {wordsOf(tab.id)?.[0]}
          </button>
        ))}
      </div>
      <div {...sx(null, x.own)}>
        {items.map((it) => {
          const done = liveSrc.has(it.src)
          return (
            <div key={it.src} {...sx(null, x.ownRow)}>
              <span {...sx(null, x.pre, x.preSm)} style={{ color: meta.tint }}>
                <Icon name={meta.icon ?? ''} />
              </span>
              <span {...sx('grow', x.ownTitle)}>
                {it.title || (it.exId ? exerciseNameFor(exOr(it.exId)) : wordsOf(kind)?.[1])}
              </span>
              {done ? (
                <span className="tag acc">
                  <Icon name="check" />
                  Shared
                </span>
              ) : (
                <Button size="sm" variant="tinted" disabled={shared === null} onClick={() => pick(it)}>
                  Share
                </Button>
              )}
            </div>
          )
        })}
        {!items.length && (
          <p {...sx('small dim', x.ownEmpty)}>
            Nothing of yours to share here yet. Things you took from the community are not yours to share again.
          </p>
        )}
      </div>
      <Button variant="ghost" onClick={close}>
        Done
      </Button>
    </div>
  )
}

// The consent, per item, every time: public to everyone here, and it is yours to share.
function ConsentSheet({
  type,
  it,
  close,
  done,
}: {
  type: string
  it: Pick<OwnItem, 'src' | 'title' | 'payload' | 'exId'>
  close: () => void
  done: () => void
}) {
  const config = useStore((s) => s.config)
  const lib = libraryOf(config)
  const toast = useUI((s) => s.toast)
  const personal = TYPE[type]?.personal
  const exName = it.exId ? exerciseNameFor(exOr(it.exId)) : ''
  const defTitle = it.title || (exName ? exName.charAt(0).toUpperCase() + exName.slice(1) : '')
  const [title, setTitle] = useState(defTitle)
  const [desc, setDesc] = useState('')
  const [own, setOwn] = useState(false)
  const [busy, setBusy] = useState(false)
  const consent = consentOf(lib)
  const words = libraryConsentWords(consent)
  const payload = it.payload.exId && !it.payload.exName ? { ...it.payload, exName: defTitle } : it.payload
  const go = async () => {
    setBusy(true)
    const body = {
      type,
      src: it.src,
      title: title.trim(),
      desc: desc.trim(),
      lang: 'en',
      payload,
      consent: { v: consent?.v, hash: consent?.hash, own },
    }
    let tries = 0
    for (;;) {
      try {
        const r = await publishShared(body)
        toast(r.status === 'pending' ? 'On its way. An admin will have a quick look.' : 'Shared. Your gym thanks you.')
        done()
        return
      } catch (e) {
        // The files are not on the server yet: send what this device owes, then once more.
        const err = errorOf(e)
        if (err?.code === 'media-missing' && tries++ < 1) {
          try {
            const { syncMedia } = await import('../lib/media-sync.ts')
            await syncMedia({ force: true })
          } catch {
            /* try anyway */
          }
          continue
        }
        setBusy(false)
        toast(
          err?.code === 'media-missing'
            ? 'Your files are still on their way to the server. Try again in a minute.'
            : sharedError(err),
        )
        return
      }
    }
  }
  return (
    <div {...sx(null, x.sheet, x.consent)}>
      <h3 {...sx(null, x.h3)}>Share with this server?</h3>
      <p {...sx(null, x.server)}>
        <Icon name="globe" />
        {serverName()}
      </p>
      <label {...sx(null, x.field)}>
        <span {...sx(null, x.fieldLabel)}>Title</span>
        <TextField {...sx(null, x.input)} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label {...sx(null, x.field)}>
        <span {...sx(null, x.fieldLabel)}>A few words about it</span>
        <TextArea
          {...sx(null, x.input, x.textarea)}
          value={desc}
          maxLength={500}
          rows={3}
          placeholder="What it is, who it is for"
          onChange={(e) => setDesc(e.target.value)}
        />
      </label>
      {personal && (
        <p {...sx(null, x.warn)} role="note">
          <Icon name="shield" />
          Careful: this is a photo of you. Everyone on this server can see it and could save it with a screenshot. Sure?
        </p>
      )}
      {!!lib?.review || personal ? (
        <p className="small dim">An admin looks at it before anyone else can see it.</p>
      ) : null}
      <p {...sx(null, x.consentText)}>{words}</p>
      <label {...sx(null, x.ownCheck)}>
        <Check {...sx(null, x.check)} checked={own} onChange={setOwn} label="It is mine to share" />
        <span>It is mine to share. I made it, recorded it or may pass it on, and it is not an openGym animation.</span>
      </label>
      <Button variant="primary" disabled={!own || busy || !title.trim()} onClick={go}>
        {busy ? 'Sharing…' : 'Share it'}
      </Button>
      <Button variant="ghost" onClick={close}>
        Not now
      </Button>
    </div>
  )
}

/* ---------------------------------------------------------------- your picture */

// Your profile picture next to your name on what you share: a switch, with its own consent.
function AvatarShareRow({ lib }: { lib: ReturnType<typeof libraryOf> }) {
  const S = useStore((s) => s.S)
  const toast = useUI((s) => s.toast)
  const [item, setItem] = useState<SharedItem | null | undefined>(undefined)
  const pic = S?.avatar?.m || null
  const types: unknown = lib?.types
  const can = Array.isArray(types) && types.includes('avatar') && !!pic
  useEffect(() => {
    if (!can) return
    listShared({ type: 'avatar', mine: true })
      .then((r) => setItem((r.items || []).find((i) => i.status === 'live' || i.status === 'pending') || null))
      .catch(() => setItem(null))
  }, [can, pic?.hash])
  if (!can || !pic || item === undefined) return null
  const sharedNow = !!item && item.media?.[0] === pic.hash
  const flip = () => {
    if (item && sharedNow) {
      withdrawShared(item.id ?? '')
        .then(() => {
          setItem(null)
          toast('Your picture is not shown any more.')
        })
        .catch((e) => toast(sharedError(errorOf(e))))
      return
    }
    useUI.getState().openSheet((close) => (
      <ConsentSheet
        type="avatar"
        it={{ src: 'avatar', title: 'Profile picture', payload: { m: pic } }}
        close={close}
        done={() => {
          close()
          listShared({ type: 'avatar', mine: true })
            .then((r) => setItem((r.items || []).find((i) => i.status !== 'withdrawn') || null))
            .catch(() => {})
        }}
      />
    ))
  }
  return (
    <div {...sx(null, x.avatar)}>
      <Face by={{ name: useStore.getState().user?.name, avatar: sharedNow ? pic.hash : null }} size={32} />
      <span className="grow">Show your picture next to your name on things you share?</span>
      <Button size="sm" {...sx(null, x.nowrap)} variant={sharedNow ? 'plain' : 'tinted'} onClick={flip}>
        {sharedNow ? 'Hide it' : 'Show it'}
      </Button>
    </div>
  )
}
