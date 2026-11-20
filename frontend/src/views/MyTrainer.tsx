// Settings → Account → Trainer & gym (docs/TRAINERS.md): what each trainer and gym lead sees of
// this profile, per category, with a way to change it, end it, or connect a new trainer by code.
// The member decides, the server enforces: every change here is a request the server checks, and
// counts from the trainer's very next request. Only shown with config.trainers (TRAINERS=on).
import { componentStyles } from './MyTrainer.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './MyTrainer.styles.ts'
import { useEffect, useRef, useState } from 'react'
import {
  readCodePreview,
  readInbox,
  readLog,
  readMember,
  readSharing,
  type CodePreview,
  type Connection,
  type Inbox,
  type InboxItem,
  type MemberGym,
  type SharingLogRow,
  type SharingOverview,
  type UndoItem,
} from '../components/trainer-types.ts'
import { useLocation } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate } from '../lib/format.ts'

import { CATEGORY_IDS, TRAINER_DEFAULTS, leadScopes, sharesNothing } from '../lib/sharing-scopes.ts'
import {
  getSharing,
  checkCode,
  connectTrainer,
  declineCode,
  updateGrant,
  disconnectGrant,
  leaveGym,
  sharingLog,
  sharingExport,
  categoryLabel,
  levelLabel,
  levelsFor,
  summarize,
  consentWords,
  logLine,
  sharingError,
} from '../lib/sharing-api.ts'
import { confirmSheet } from '../sheets.tsx'
import { Section, Row, SelectRow, Button, TextField } from '../components/ui.tsx'
import Icon from '../components/Icon.tsx'
import {
  getInbox,
  answerItem,
  markSeen,
  undoChange,
  previewGrant,
  changeLines,
  trainerError,
} from '../lib/trainer-api.ts'
import { noticeText } from '../lib/trainer-notice-text.ts'
import TrainerMember from '../components/TrainerMember.tsx'

type ScopeMap = Record<string, string>

const ICON: Record<string, string> = {
  metrics: 'gauge',
  workouts: 'dumbbell',
  plans: 'calendar',
  bodyweight: 'scale',
  measurements: 'ruler',
  photos: 'image',
  notes: 'pencil',
}
const TINT: Record<string, string> = {
  metrics: 'var(--blue)',
  workouts: 'var(--green)',
  plans: 'var(--orange)',
  bodyweight: 'var(--teal)',
  measurements: 'var(--indigo)',
  photos: 'var(--pink)',
  notes: 'var(--yellow)',
}

// One row per category. `cap` keeps the gym lead row at See; `ceiling` keeps it under the trainer's.
function ScopeRows({
  scopes,
  onChange,
  cap = 'apply',
  ceiling,
}: {
  scopes: ScopeMap
  onChange: (scopes: ScopeMap) => void
  cap?: string
  ceiling?: ScopeMap
}) {
  return CATEGORY_IDS.map((cat) => {
    let opts = levelsFor(cat, cap)
    if (ceiling) opts = opts.filter((lv) => lv === 'off' || ceiling[cat] !== 'off')
    if (opts.length < 2)
      return (
        <Row key={cat} icon={ICON[cat]} iconTint={TINT[cat]} title={categoryLabel(cat)} value={levelLabel('off')} />
      )
    return (
      <SelectRow
        key={cat}
        icon={ICON[cat]}
        iconTint={TINT[cat]}
        title={categoryLabel(cat)}
        value={scopes[cat] || 'off'}
        options={opts.map((lv) => ({ value: lv, label: levelLabel(lv) }))}
        onChange={(v) => onChange({ ...scopes, [cat]: v })}
      />
    )
  })
}

// "Sees: …" and "May suggest: …" under a name, so the page answers the question without a tap.
function shareLine(scopes: ScopeMap) {
  const parts: string[] = []
  const sees = summarize(scopes, 'view', true)
  if (sees) parts.push(`Sees: ${sees}`)
  const sug = summarize(scopes, 'suggest'),
    app = summarize(scopes, 'apply')
  if (sug) parts.push(`May suggest: ${sug}`)
  if (app) parts.push(`May change: ${app}`)
  return parts.length ? parts.join('. ') : 'Sees nothing right now'
}

// The consent screen: who, which gym, who is responsible, what each side may, and the text.
interface CodeSheetProps {
  code: string
  preview: CodePreview
  lang: string
  close: () => void
  done: () => void
}

function ConsentSheet({ code, preview, lang, close, done }: CodeSheetProps) {
  const toast = useUI((s) => s.toast)
  const [scopes, setScopes] = useState<ScopeMap>(preview.defaults || TRAINER_DEFAULTS)
  const mode = preview.leadMode
  const hasLead = !!preview.gym && mode !== 'none'
  const [lead, setLead] = useState<ScopeMap | null>(preview.leadDefaults || null)
  const [busy, setBusy] = useState(false)
  // The lead row follows the trainer row down as it is edited, never up past what was ticked.
  const shownLead = hasLead ? leadScopes(mode, scopes, mode === 'row' ? lead : null) : null
  const nothing = sharesNothing(scopes)
  const yes = () => {
    setBusy(true)
    connectTrainer({ code, scopes, leadScopes: shownLead ?? undefined, consent: preview.consent, lang })
      .then(() => {
        close()
        toast(`Sent. ${preview.trainer.name} confirms it next.`)
        done()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharingError(e))
      })
  }
  const no = () => {
    declineCode(code).catch(() => {})
    close()
  }
  return (
    <>
      <h3>{`Connect with ${preview.trainer.name}?`}</h3>
      {preview.gym && (
        <p className="intg-lead" style={{ marginBottom: 6 }}>
          {`Trainer at ${preview.gym.name}`}
          {preview.gym.contact ? (
            <>
              <br />
              {`Responsible: ${preview.gym.contact}`}
            </>
          ) : null}
        </p>
      )}
      <Section title={`${preview.trainer.name} can`} footer={`${preview.trainer.name} sees only what is on here.`}>
        <ScopeRows scopes={scopes} onChange={setScopes} />
      </Section>
      {hasLead && (
        <Section
          title={preview.gym?.leads?.length ? `Gym lead (${preview.gym.leads.join(', ')})` : 'Gym lead'}
          footer="The gym lead only ever sees, never changes. Switch off what they should not see."
        >
          {mode === 'row' ? (
            <ScopeRows scopes={shownLead ?? {}} onChange={setLead} cap="view" ceiling={scopes} />
          ) : (
            <Row title={shareLine(shownLead ?? {})} />
          )}
        </Section>
      )}
      <p className="intg-lead">{consentWords(preview.consent)}</p>
      {nothing && (
        <p className="intg-problem" role="alert" style={{ marginBottom: 10 }}>
          Share at least one thing, or tap Not now.
        </p>
      )}
      <Button variant="primary" disabled={busy || nothing} onClick={yes}>
        Connect
      </Button>
      <div style={{ height: 8 }} />
      <Button onClick={no} disabled={busy}>
        Not now
      </Button>
    </>
  )
}

// A gym's join code (GY-…): no trainer, only the gym lead row, under the lead text.
const LEAD_CONSENT =
  'You are joining this gym. Its gym lead sees your name and the categories you mark here, never more than view. You can change this or leave the gym any time, and it stops working the moment you do.'
function JoinGymSheet({ code, preview, lang, close, done }: CodeSheetProps) {
  const toast = useUI((s) => s.toast)
  const mode = preview.leadMode
  const [lead, setLead] = useState<ScopeMap>(preview.leadDefaults || {})
  const [busy, setBusy] = useState(false)
  const yes = () => {
    setBusy(true)
    connectTrainer({ code, scopes: {}, leadScopes: lead, consent: preview.consent, lang })
      .then(() => {
        close()
        toast(`Welcome to ${gym.name}`)
        done()
      })
      .catch((e) => {
        setBusy(false)
        toast(sharingError(e))
      })
  }
  const gym: MemberGym = preview.gym || { id: '', name: '' }
  if (preview.member)
    return (
      <>
        <h3>{gym.name}</h3>
        <p className="intg-lead">You are in this gym already.</p>
        <Button onClick={close}>Close</Button>
      </>
    )
  return (
    <>
      <h3>{`Join ${gym.name}?`}</h3>
      {gym.contact && (
        <p className="intg-lead" style={{ marginBottom: 6 }}>
          {`Responsible: ${gym.contact}`}
        </p>
      )}
      {mode !== 'none' ? (
        <Section
          title={gym.leads?.length ? `Gym lead (${gym.leads.join(', ')})` : 'Gym lead'}
          footer="The gym lead only ever sees, never changes. Switch off what they should not see."
        >
          <ScopeRows scopes={lead} onChange={setLead} cap="view" />
        </Section>
      ) : (
        <p className="intg-lead">The gym lead sees your name, nothing else.</p>
      )}
      <p className="intg-lead">{preview.consent?.text === LEAD_CONSENT ? LEAD_CONSENT : preview.consent?.text}</p>
      <Button variant="primary" disabled={busy} onClick={yes}>
        Join
      </Button>
      <div style={{ height: 8 }} />
      <Button onClick={close} disabled={busy}>
        Not now
      </Button>
    </>
  )
}

// What a trainer or gym sent: suggestions to take or leave, comments, notices, the private offer.
function InboxCard({
  item,
  unit,
  onAnswer,
}: {
  item: InboxItem
  unit: string
  onAnswer: (item: InboxItem, yes: boolean) => void
}) {
  const who = item.from?.name || 'A former trainer'
  const when = fmtDate(new Date(item.at).toISOString().slice(0, 10))
  if (item.kind === 'suggest')
    return (
      <div className="tr-card tr-inbox">
        <div className="tr-inbox-h">
          <span className="tr-inbox-i" style={{ '--tint': 'var(--orange)' }}>
            <Icon name="lightbulb" />
          </span>
          <span>
            <b>{`${who} suggests`}</b>
            <span className="tr-tile-s"> · {when}</span>
          </span>
        </div>
        <ul className={'tr-inbox-l ' + stylex.props(styles.trInboxL).className}>
          {changeLines(item.summary, unit).map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
        {item.message && <p className={'tr-quote ' + stylex.props(styles.trQuote).className}>{item.message}</p>}
        <div className="tr-code-a">
          <Button size="sm" variant="primary" onClick={() => onAnswer(item, true)}>
            Take it
          </Button>
          <Button size="sm" variant="tinted" onClick={() => onAnswer(item, false)}>
            No thanks
          </Button>
        </div>
      </div>
    )
  if (item.kind === 'offer')
    return (
      <div className="tr-card tr-inbox">
        <div className="tr-inbox-h">
          <span className="tr-inbox-i" style={{ '--tint': 'var(--blue)' }}>
            <Icon name="personCircle" />
          </span>
          <span>
            <b>{`${item.names?.[0] || who} left ${item.names?.[1] || ''}`}</b>
          </span>
        </div>
        <p className={'tr-inbox-p ' + stylex.props(styles.trInboxP).className}>
          {`Keep training together privately? Your sharing stays as it is, without the gym lead. Until ${fmtDate(new Date(item.expires ?? NaN).toISOString().slice(0, 10))}, then it ends by itself.`}
        </p>
        <div className="tr-code-a">
          <Button size="sm" variant="primary" onClick={() => onAnswer(item, true)}>
            Stay connected
          </Button>
          <Button size="sm" variant="tinted" onClick={() => onAnswer(item, false)}>
            End it
          </Button>
        </div>
      </div>
    )
  const isComment = item.kind === 'comment'
  const n = isComment ? null : noticeText(item.notice, item.names || [])
  return (
    <div className={'tr-card tr-inbox' + (item.seen ? '' : ' new')}>
      <div className="tr-inbox-h">
        <span className="tr-inbox-i" style={{ '--tint': isComment ? 'var(--green)' : 'var(--indigo)' }}>
          <Icon name={isComment ? 'chat' : 'bell'} />
        </span>
        <span>
          <b>
            {isComment
              ? item.workout || item.about
                ? `${who} on ${item.workout ? item.workout.name || 'Workout' : item.about}`
                : who
              : n?.title}
          </b>
          <span className="tr-tile-s"> · {when}</span>
        </span>
        <button className="tr-x" onClick={() => onAnswer(item, false)} aria-label="Dismiss">
          <Icon name="xmark" />
        </button>
      </div>
      {isComment ? (
        <p className={'tr-quote ' + stylex.props(styles.trQuote).className}>{item.text}</p>
      ) : (
        n?.body && <p className={'tr-inbox-p ' + stylex.props(styles.trInboxP).className}>{n.body}</p>
      )}
    </div>
  )
}

export default function MyTrainerPage() {
  const S = useStore((s) => s.S)
  const lang = 'en' // the consent text shown, recorded with the grant
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  const loc = useLocation()
  const [d, setD] = useState<SharingOverview | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [log, setLog] = useState<SharingLogRow[] | null>(null)
  const [code, setCode] = useState(() => new URLSearchParams(loc.search).get('code') || '')
  const [busy, setBusy] = useState(false)
  const autoChecked = useRef(false)

  const [inbox, setInbox] = useState<Inbox | null>(null)
  const load = () => {
    getSharing()
      .then((r) => {
        setD(readSharing(r))
        setErr(null)
      })
      .catch((e) => setErr(sharingError(e)))
    sharingLog()
      .then((r) => setLog(readLog(r)))
      .catch(() => setLog([]))
    getInbox()
      .then((r) => setInbox(readInbox(r)))
      .catch(() => setInbox(null))
  }
  useEffect(load, [])
  // Opening the page is reading it: the notice on Home goes away.
  useEffect(() => {
    if (inbox?.unseen) markSeen().catch(() => {})
  }, [inbox?.unseen])
  const answer = (item: InboxItem, yes: boolean) => {
    const extra =
      item.kind === 'offer' && yes
        ? { consent: d?.consent ? { v: d.consent.v, hash: d.consent.hash } : undefined, lang }
        : undefined
    answerItem(item.id, yes, extra)
      .then((r) => {
        const paused = !!r.paused
        if (item.kind === 'suggest')
          toast(yes ? 'Done. It syncs to your devices in a moment.' : 'Turned down. No hard feelings.')
        if (item.kind === 'offer')
          toast(
            yes
              ? paused
                ? 'Kept. It starts once they may train privately here.'
                : 'Kept. Same sharing, no gym in between.'
              : 'Ended.',
          )
        load()
      })
      .catch((e) => {
        toast(trainerError(e))
        load()
      })
  }
  const undo = (u: UndoItem, force?: boolean): Promise<void> =>
    undoChange(u.id, force)
      .then(() => {
        toast('Undone. Your devices catch up in a moment.')
        load()
      })
      .catch((e) => {
        if (e?.data?.code === 'changed-since') {
          confirmSheet({
            title: 'Undo anyway?',
            message: `You changed it yourself since. Undo puts it back the way it was before ${u.by?.name || 'your trainer'}.`,
            confirmText: 'Undo',
            onConfirm: () => undo(u, true),
          })
          return
        }
        toast(trainerError(e))
      })
  const preview = (c: Connection) =>
    previewGrant(c.id)
      .then((p) =>
        openSheet(
          (close) => (
            <>
              <TrainerMember d={readMember(p)} preview />
              <Button onClick={close}>Close</Button>
            </>
          ),
          { wide: true },
        ),
      )
      .catch((e) => toast(sharingError(e)))

  const check = (c?: string) => {
    const typed = (c ?? code).trim()
    if (!typed) return
    setBusy(true)
    checkCode(typed)
      .then((raw) => {
        const preview = readCodePreview(raw)
        return openSheet((close) =>
          preview.kind === 'gym' ? (
            <JoinGymSheet
              code={typed}
              preview={preview}
              lang={lang}
              close={close}
              done={() => {
                setCode('')
                load()
              }}
            />
          ) : (
            <ConsentSheet
              code={typed}
              preview={preview}
              lang={lang}
              close={close}
              done={() => {
                setCode('')
                load()
              }}
            />
          ),
        )
      })
      .catch((e) => toast(sharingError(e)))
      .finally(() => setBusy(false))
  }
  // Opened from a trainer's QR (#/settings/trainer?code=…): straight to the consent screen.
  useEffect(() => {
    if (autoChecked.current || !code || !d) return
    autoChecked.current = true
    check(code)
  }, [d])

  const change = (g: { id: string }, scopes: ScopeMap) => {
    if (!d?.consent) return
    return updateGrant({ id: g.id, scopes, consent: d.consent, lang })
      .then(() => {
        toast('Saved. It counts right away.')
        load()
      })
      .catch((e) => toast(sharingError(e)))
  }
  const disconnect = (g: Connection, name: string) =>
    confirmSheet({
      title: `Disconnect ${name}?`,
      message: `It stops the moment you tap. ${name} notices on the next reload.`,
      confirmText: 'Disconnect',
      danger: true,
      onConfirm: () =>
        disconnectGrant(g.id)
          .then(() => {
            toast('Disconnected')
            load()
          })
          .catch((e) => toast(sharingError(e))),
    })
  const leave = (gym: MemberGym) =>
    confirmSheet({
      title: `Leave ${gym.name}?`,
      message: 'Your gym lead and the trainers of this gym stop seeing anything. Private trainers stay.',
      confirmText: 'Leave',
      danger: true,
      onConfirm: () =>
        leaveGym(gym.id)
          .then(() => {
            toast(`You left ${gym.name}`)
            load()
          })
          .catch((e) => toast(sharingError(e))),
    })
  const download = () =>
    sharingExport()
      .then((r) => {
        const json = JSON.stringify(r, null, 2),
          name = 'opengym-sharing.json'

        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      })
      .catch((e) => toast(sharingError(e)))

  if (err && !d)
    return (
      <Section footer={err}>
        <Row icon="reset" title="Try again" onClick={load} accessory="chevron" />
      </Section>
    )
  if (!d)
    return (
      <div className="muted small" style={{ padding: 16 }}>
        Loading…
      </div>
    )

  const open = (inbox?.items || []).filter((i) => i.status === 'open')
  const undos = (inbox?.undo || []).filter((u) => u.canUndo || u.undoneAt).slice(0, 15)
  return (
    <>
      {open.length > 0 && (
        <Section title="For you">
          <div className={'tr-inbox-list ' + stylex.props(componentStyles.trInboxList).className}>
            {open.map((i) => (
              <InboxCard key={i.id} item={i} unit={S.unit === 'lb' ? 'lb' : 'kg'} onAnswer={answer} />
            ))}
          </div>
        </Section>
      )}
      <Section
        title="Add a trainer"
        footer="Your trainer gives you a code or a QR. Nothing is shared until you say yes."
      >
        <div className="intg-field" style={{ margin: '10px 12px' }}>
          <label className="intg-label" htmlFor="trainer-code">
            Trainer or gym code
          </label>
          <TextField
            id="trainer-code"
            name="trainer-code"
            placeholder="TR-XXXXX-XXXXX"
            value={code}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={20}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') check()
            }}
          />
        </div>
        <div style={{ margin: '0 12px 12px' }}>
          <Button variant="primary" size="sm" disabled={busy || !code.trim()} onClick={() => check()}>
            Check code
          </Button>
        </div>
      </Section>

      {d.connections.map((c) => {
        const name = c.trainer.name || 'A former trainer'
        const status =
          c.status === 'pending'
            ? `Waiting for ${name} to say yes`
            : c.paused
              ? 'Paused for now. Nothing is shared while it is.'
              : `Connected since ${fmtDate(new Date(c.since).toISOString().slice(0, 10))}`
        return (
          <div key={c.id}>
            <Section title={c.gym ? `${name} at ${c.gym.name}` : name} footer="Changes count right away.">
              <Row icon="personCircle" iconTint="var(--acc)" title={status} subtitle={shareLine(c.scopes)} />
              <ScopeRows scopes={c.scopes} onChange={(s) => change(c, s)} />
            </Section>
            {c.lead && (
              <Section
                title={c.gym?.leads?.length ? `Gym lead (${c.gym.leads.join(', ')})` : 'Gym lead'}
                footer="The gym lead only ever sees, never changes. Switch off what they should not see."
              >
                {d.leadMode === 'row' ? (
                  <ScopeRows scopes={c.lead.scopes} onChange={(s) => c.lead && change(c.lead, s)} cap="view" ceiling={c.scopes} />
                ) : (
                  <Row title={shareLine(c.lead.scopes)} />
                )}
              </Section>
            )}
            <Section>
              {c.status === 'active' && (
                <Row
                  icon="magnifier"
                  iconTint="var(--blue)"
                  title={`See what ${name} sees`}
                  accessory="chevron"
                  onClick={() => preview(c)}
                />
              )}
              <Row icon="signOut" iconTint="var(--red)" title="Disconnect" danger onClick={() => disconnect(c, name)} />
            </Section>
          </div>
        )
      })}

      {d.gyms.length > 0 && (
        <Section title="Your gyms">
          {d.gyms.map((g) => (
            <Row
              key={g.id}
              icon="mapPin"
              iconTint="var(--green)"
              title={g.name}
              subtitle={g.contact ? `Responsible: ${g.contact}` : null}
              value="Leave"
              onClick={() => leave(g)}
            />
          ))}
        </Section>
      )}

      {undos.length > 0 && (
        <Section
          title="What your trainers changed"
          footer="Undo puts back what was there before, on all your devices. For 30 days."
        >
          {undos.map((u) => (
            <Row
              key={u.id}
              icon={u.accepted ? 'lightbulb' : 'pencil'}
              iconTint={u.accepted ? 'var(--orange)' : 'var(--acc)'}
              title={changeLines(u.summary, S.unit === 'lb' ? 'lb' : 'kg').join(', ') || 'A change'}
              subtitle={
                (u.accepted
                  ? `${u.by?.name || 'A former trainer'} suggested, you took it`
                  : `By ${u.by?.name || 'A former trainer'}`) +
                ' · ' +
                fmtDate(new Date(u.at).toISOString().slice(0, 10))
              }
              value={u.undoneAt ? 'Undone' : null}
            >
              {!u.undoneAt && (
                <Button size="xs" variant="tinted" icon="undo" onClick={() => undo(u)}>
                  Undo
                </Button>
              )}
            </Row>
          ))}
        </Section>
      )}

      <Section title="Sharing log" footer="Only you can read this.">
        {log && !log.length && <Row title="Nothing here yet." />}
        {(log || []).slice(0, 30).map((e) => (
          <Row
            key={e.id}
            title={logLine(e)}
            subtitle={fmtDate(new Date(e.last || e.at).toISOString().slice(0, 10))}
            value={(e.n ?? 0) > 1 ? '×' + e.n : null}
          />
        ))}
        <Row
          icon="download"
          iconTint="var(--blue)"
          title="Download my sharing record"
          subtitle="Everything this server keeps about your sharing, in one file."
          accessory="chevron"
          onClick={download}
        />
      </Section>
    </>
  )
}
