/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, Show } from 'solid-js'
import type { PublishSharedBody } from '../../generated/models/index.ts'
import { publishShared } from '../../data/community.solid.ts'
import { sessionSignal } from '../../data/session.solid.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { libraryOf, libraryConsentWords, sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import { TYPE, type OwnItem } from '../../lib/shared-items.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { exOr } from '../../lib/exercises.ts'
import { Button, Check, TextField, TextArea } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'
import { serverName } from './community-model.ts'

type LibraryConsent = { v?: number; hash?: string; text?: string }

function defaultTitle(it: Pick<OwnItem, 'title' | 'exId'>) {
  const name = it.exId ? exerciseNameFor(exOr(it.exId)) : ''
  return it.title || name.charAt(0).toUpperCase() + name.slice(1)
}

export default function ConsentSheet(props: {
  type: string
  it: Pick<OwnItem, 'src' | 'title' | 'payload' | 'exId'>
  close: () => void
  done: () => void
}) {
  const lib = useStore.select((s) => libraryOf(s.config))
  const consent = createMemo(() => {
    const value = lib()?.consent
    return value != null && typeof value === 'object' ? (value as LibraryConsent) : null
  })
  const personal = createMemo(() => TYPE[props.type]?.personal)
  const [title, setTitle] = createSignal(() => defaultTitle(props.it))
  const [desc, setDesc] = createSignal('')
  const [own, setOwn] = createSignal(false)
  const [busy, setBusy] = createSignal(false)
  const server = serverName()
  const go = async () => {
    if (!own() || !title().trim() || busy()) return
    const toast = useUI.getState().toast
    const signal = sessionSignal()
    setBusy(true)
    const terms = consent()
    const { src, payload } = props.it
    const body: PublishSharedBody = {
      type: props.type,
      src,
      title: title().trim(),
      desc: desc().trim(),
      lang: 'en',
      payload: payload.exId && !payload.exName ? { ...payload, exName: defaultTitle(props.it) } : payload,
      consent: { v: terms?.v, hash: terms?.hash, own: own() },
    }
    let tries = 0
    for (;;) {
      try {
        if (signal.aborted) throw signal.reason
        const r = await publishShared(body)
        toast(r.status === 'pending' ? 'On its way. An admin will have a quick look.' : 'Shared. Your gym thanks you.')
        props.done()
        return
      } catch (e) {
        // The files are not on the server yet: send what this device owes, then once more.
        const err = sharedErrorFields(e)
        if (err?.code === 'media-missing' && tries++ < 1) {
          try {
            const { syncMedia } = await import('../../lib/media-sync.ts')
            if (!signal.aborted) await syncMedia({ force: true })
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
        {server}
      </p>
      <label {...sx(null, x.field)}>
        <span {...sx(null, x.fieldLabel)}>Title</span>
        <TextField
          {...sx(null, x.input)}
          value={title()}
          maxlength={60}
          onInput={(e) => setTitle(e.currentTarget.value)}
        />
      </label>
      <label {...sx(null, x.field)}>
        <span {...sx(null, x.fieldLabel)}>A few words about it</span>
        <TextArea
          {...sx(null, x.input, x.textarea)}
          value={desc()}
          maxlength={500}
          rows={3}
          placeholder="What it is, who it is for"
          onInput={(e) => setDesc(e.currentTarget.value)}
        />
      </label>
      <Show when={personal()}>
        <p {...sx(null, x.warn)} role="note">
          <Icon name="shield" />
          Careful: this is a photo of you. Everyone on this server can see it and could save it with a screenshot. Sure?
        </p>
      </Show>
      <Show when={lib()?.review || personal()}>
        <p class="small dim">An admin looks at it before anyone else can see it.</p>
      </Show>
      <p {...sx(null, x.consentText)}>{libraryConsentWords(consent())}</p>
      <label {...sx(null, x.ownCheck)}>
        <Check {...sx(null, x.check)} checked={own()} onChange={setOwn} label="It is mine to share" />
        <span>It is mine to share. I made it, recorded it or may pass it on, and it is not an openGym animation.</span>
      </label>
      <Button variant="primary" disabled={!own() || busy() || !title().trim()} onClick={go}>
        {busy() ? 'Sharing…' : 'Share it'}
      </Button>
      <Button variant="ghost" onClick={() => props.close()}>
        Not now
      </Button>
    </div>
  )
}
