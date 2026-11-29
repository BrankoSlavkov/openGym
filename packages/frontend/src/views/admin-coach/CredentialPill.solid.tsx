/** @jsxImportSource @solidjs/web */
import { Switch, Match, createMemo } from 'solid-js'
import type { AdminCoachAuth } from '../../generated/models/index.ts'
import { sx } from '../../solid/sx.ts'
import { pill } from '../Admin.styles.ts'

export default function CredentialPill(props: { auth: AdminCoachAuth | undefined }) {
  const s = createMemo(() => props.auth?.state)
  return (
    <Switch fallback={<span {...sx('adm-pill', ...pill('warn'))}>needed</span>}>
      <Match when={s() === 'connected'}>
        <span {...sx('adm-pill', ...pill('ok'))}>connected{props.auth?.account ? ' · ' + props.auth.account : ''}</span>
      </Match>
      <Match when={s() === 'not-required'}>
        <span {...sx('adm-pill', ...pill())}>not needed</span>
      </Match>
      <Match when={s() === 'optional'}>
        <span {...sx('adm-pill', ...pill())}>optional, none saved</span>
      </Match>
      <Match when={s() === 'unreadable'}>
        <span {...sx('adm-pill', ...pill('bad'))}>can't be read</span>
      </Match>
    </Switch>
  )
}
