/** @jsxImportSource @solidjs/web */
import { createSignal, Errored, lazy, Loading } from 'solid-js'
import type { OidcRowProps } from '../../components/OidcAccount.solid.tsx'

export type OidcAccountProps = OidcRowProps
const OidcRow = lazy(() => import('../../components/OidcAccount.solid.tsx'))

export function createOidcAccountView() {
  const [props, setProps] = createSignal<OidcAccountProps>({})
  return {
    update: (value: OidcAccountProps) => {
      setProps(value)
    },
    view: () => (
      <Errored fallback={null}>
        <Loading fallback={null}>
          <OidcRow state={props().state} changed={props().changed} />
        </Loading>
      </Errored>
    ),
  }
}
