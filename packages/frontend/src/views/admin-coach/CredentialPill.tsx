import type { AdminCoachAuth } from '../../generated/models/index.ts'
import { sx } from '../../lib/sx.ts'
import { pill } from '../Admin.styles.ts'

export default function CredentialPill({ auth }: { auth: AdminCoachAuth | undefined }) {
  const s = auth?.state
  if (s === 'connected')
    return <span {...sx('adm-pill', ...pill('ok'))}>connected{auth?.account ? ' · ' + auth.account : ''}</span>
  if (s === 'not-required') return <span {...sx('adm-pill', ...pill())}>not needed</span>
  if (s === 'optional') return <span {...sx('adm-pill', ...pill())}>optional, none saved</span>
  if (s === 'unreadable') return <span {...sx('adm-pill', ...pill('bad'))}>can't be read</span>
  return <span {...sx('adm-pill', ...pill('warn'))}>needed</span>
}
