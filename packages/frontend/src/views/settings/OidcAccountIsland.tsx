import { useLayoutEffect, useMemo } from 'react'
import { SolidIsland } from '../../shell/SolidIsland.tsx'
import { createOidcAccountView, type OidcAccountProps } from './oidc-account-view.solid.tsx'

export default function OidcAccountIsland(props: OidcAccountProps) {
  const account = useMemo(() => createOidcAccountView(), [])
  useLayoutEffect(() => account.update(props), [account, props])
  return <SolidIsland view={account.view} />
}
