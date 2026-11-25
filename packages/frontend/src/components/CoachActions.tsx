// What the Coach offered to do in a chat answer (api/coach/core/ask-actions.js): each one a card
// that opens a preview, and nothing happens until "yes" there. Routines and plan edits never come
// this way; they arrive as the plan card or the review card with their own Apply and Undo.
// Also: the pages a web-researched answer used, as links under it.
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { EXIDX } from '../lib/exercises.ts'
import {
  confirmSheet,
  exerciseDetailSheet,
  customExSheet,
  startBuiltSession,
  startFlow,
  planImportSheet,
} from '../sheets.tsx'
import { parsePlan } from '../lib/plan-share.ts'
import Icon from './Icon.tsx'
import * as stylex from '@stylexjs/stylex'
import { sx } from '../lib/sx.ts'
import type { AppState } from '../lib/domain-types.ts'

// What the Coach offered to do, under its answer, and where it looked (was in coach.css).
const styles = stylex.create({
  acts: { display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8, width: '100%' },
  act: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '11px 12px',
    borderRadius: 14,
    border: '1px solid var(--sep)',
    backgroundColor: { default: 'var(--surface)', ':active': 'var(--surface-2)' },
    color: 'var(--label)',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    transition: {
      default: 'transform 140ms cubic-bezier(.23,1,.32,1),background-color 160ms ease',
      '@media (prefers-reduced-motion:reduce)': 'background-color 160ms ease',
    },
    transform: {
      default: null,
      ':active': { default: 'scale(.98)', '@media (prefers-reduced-motion:reduce)': 'none' },
    },
  },
  actIcon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'var(--acc-soft)',
    color: 'var(--acc)',
    flex: 'none',
  },
  actText: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 },
  actTitle: { fontWeight: 600, fontSize: 'var(--fs-subhead)' },
  actSub: {
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  },
  src: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px 10px',
    marginTop: 6,
    fontSize: 'var(--fs-footnote)',
    color: 'var(--label-2)',
  },
  srcLink: {
    color: 'var(--acc-ink)',
    textDecoration: { default: 'none', ':hover': 'underline' },
    maxWidth: '16rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
})

/** One exercise of a one-off workout the Coach offered. */
export interface CoachActionItem {
  id: string
  sets: number
  sec?: number
  reps?: number
  weight?: number
}
/** What the Coach offered to do (api/coach/core/ask-actions.ts CardAction). */
export type CoachAction =
  | { type: 'workout'; name: string; items: CoachActionItem[] }
  | { type: 'start'; routineId: string }
  | { type: 'note'; text: string }
  | { type: 'exercise'; name: string; bp?: string; mode?: 'time' | 'reps' }
  | { type: 'show'; exId: string; name?: string }
  | { type: 'import'; libraryId: string; title?: string }
/** One page a web-researched answer read. */
export interface CoachSource {
  url: string
  title?: string
}

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => !!v && typeof v === 'object'
const str = (v: unknown): v is string => typeof v === 'string'
const optStr = (v: unknown) => (typeof v === 'string' ? v : undefined)
const optNum = (v: unknown) => (typeof v === 'number' ? v : undefined)
const toItem = (v: unknown): CoachActionItem | null =>
  isRow(v) && str(v.id) && typeof v.sets === 'number'
    ? { id: v.id, sets: v.sets, sec: optNum(v.sec), reps: optNum(v.reps), weight: optNum(v.weight) }
    : null

/** A stored chat line's action (unknown JSON) as a typed one, or null when it is not one we draw. */
export function toCoachAction(a: unknown): CoachAction | null {
  if (!isRow(a)) return null
  switch (a.type) {
    case 'workout':
      return str(a.name) && Array.isArray(a.items)
        ? { type: 'workout', name: a.name, items: a.items.map(toItem).filter((x) => x != null) }
        : null
    case 'start':
      return str(a.routineId) ? { type: 'start', routineId: a.routineId } : null
    case 'note':
      return str(a.text) ? { type: 'note', text: a.text } : null
    case 'exercise':
      return str(a.name) ? { type: 'exercise', name: a.name, bp: optStr(a.bp) } : null
    case 'show':
      return str(a.exId) ? { type: 'show', exId: a.exId, name: optStr(a.name) } : null
    case 'import':
      return str(a.libraryId) ? { type: 'import', libraryId: a.libraryId, title: optStr(a.title) } : null
    default:
      return null
  }
}

const exName = (id: string) => EXIDX[id]?.n || 'Unknown exercise'
const itemLine = (it: CoachActionItem) =>
  `${exName(it.id)} · ${it.sec ? `${it.sets} × ${it.sec} s` : `${it.sets} × ${it.reps}`}`
const NOTE_MAX = 600

/** The card's title and icon for one action. */
function look(a: CoachAction, S: AppState): { icon: string; title: string; sub?: string } | null {
  switch (a.type) {
    case 'workout':
      return {
        icon: 'play',
        title: `Start “${a.name}” now`,
        sub: a.items.length === 1 ? `${a.items.length} exercise` : `${a.items.length} exercises`,
      }
    case 'start':
      return {
        icon: 'play',
        title: `Start “${(S.routines || []).find((r) => r.id === a.routineId)?.name || 'this routine'}” now`,
      }
    case 'note':
      return { icon: 'note', title: 'Remember this', sub: a.text }
    case 'exercise':
      return { icon: 'plusCircle', title: `Add “${a.name}” to your exercises` }
    case 'show':
      return { icon: 'info', title: exName(a.exId), sub: 'How it’s done' }
    case 'import':
      return {
        icon: 'download',
        title: `Add “${a.title || 'this plan'}” to my plan`,
        sub: 'From the routines library',
      }
    default:
      return null
  }
}

/** Opens the preview for `a`; every write goes through a confirm or the app's own form. */
export function runAction(a: CoachAction) {
  const st = useStore.getState()
  const S = st.S
  const toast = useUI.getState().toast
  switch (a.type) {
    case 'workout':
      if (S.active) return toast('Finish the current workout first.')
      return confirmSheet({
        title: `Start “${a.name}” now?`,
        message: a.items.map(itemLine).join('\n'),
        confirmText: 'Start',
        onConfirm: () =>
          startBuiltSession(
            a.items.map((it) => ({
              id: it.id,
              sets: it.sets,
              mode: it.sec ? 'time' : 'reps',
              ...(it.sec ? { sec: it.sec } : { reps: it.reps }),
              weight: it.weight || 0,
            })),
            a.name,
          ),
      })
    case 'start': {
      const r = (S.routines || []).find((x) => x.id === a.routineId)
      if (!r) return toast('That routine is gone.')
      if (S.active) return toast('Finish the current workout first.')
      return confirmSheet({
        title: `Start “${r.name}” now?`,
        confirmText: 'Start',
        onConfirm: () => startFlow([r.id]),
      })
    }
    case 'note':
      return confirmSheet({
        title: 'Should the Coach remember this?',
        message: a.text,
        confirmText: 'Remember',
        onConfirm: () => {
          st.update((s) => {
            if (!s.coach?.profile) return
            const cur = String(s.coach.profile.notes || '').trim()
            s.coach.profile.notes = (cur ? cur + '\n' + a.text : a.text).slice(-NOTE_MAX)
          })
          toast('Saved to what the Coach knows about you')
        },
      })
    case 'exercise':
      return customExSheet(null, () => toast('Added to your exercises'), a.name)
    case 'show': {
      const ex = EXIDX[a.exId]
      return ex ? exerciseDetailSheet(ex) : toast('Unknown exercise')
    }
    case 'import':
      return import('../lib/routine-library.ts')
        .then((m) => m.importBundle(a.libraryId))
        .then((b) => {
          if (!b) return toast('That plan isn’t in the library any more.')
          planImportSheet(parsePlan(b, S.unit || 'kg'))
        })
        .catch(() => toast('That plan isn’t in the library any more.'))
  }
}

export function ActionCards({ actions }: { actions: readonly unknown[] | null | undefined }) {
  const S = useStore((s) => s.S)
  const list = (actions || []).flatMap((raw) => {
    const a = toCoachAction(raw)
    const l = a && look(a, S)
    return a && l ? [{ a, l }] : []
  })
  if (!list.length) return null
  return (
    <div {...stylex.props(styles.acts)}>
      {list.map(({ a, l }, i) => (
        <button key={i} type="button" {...sx('coach-act', styles.act)} onClick={() => runAction(a)}>
          <span {...stylex.props(styles.actIcon)}>
            <Icon name={l.icon} />
          </span>
          <span {...stylex.props(styles.actText)}>
            <b {...stylex.props(styles.actTitle)}>{l.title}</b>
            {l.sub && <span {...stylex.props(styles.actSub)}>{l.sub}</span>}
          </span>
          <Icon name="chevronRight" className="chev" />
        </button>
      ))}
    </div>
  )
}

const hostOf = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}
export function Sources({ list }: { list: readonly unknown[] | null | undefined }) {
  const ok = (list || []).flatMap((s): CoachSource[] =>
    isRow(s) && str(s.url) && /^https?:\/\//i.test(s.url) ? [{ url: s.url, title: optStr(s.title) }] : [],
  )
  if (!ok.length) return null
  return (
    <div {...sx('coach-src', styles.src)}>
      <span>Sources</span>
      {ok.map((s) => (
        <a key={s.url} {...stylex.props(styles.srcLink)} href={s.url} target="_blank" rel="noopener noreferrer">
          {s.title || hostOf(s.url)}
        </a>
      ))}
    </div>
  )
}
