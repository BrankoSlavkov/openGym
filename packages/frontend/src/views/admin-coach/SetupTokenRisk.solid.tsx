/** @jsxImportSource @solidjs/web */
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import { SETUP_TOKEN_RISK } from './coach-text.ts'

// The setup token's risk, said plainly where it is pasted (SETUP_TOKEN_RISK in coach-text.ts).
export default function SetupTokenRisk() {
  return (
    <div {...sx(null, adm.risk)} role="note">
      <Icon name="warning" {...sx(null, adm.riskIcon)} />
      <span>{SETUP_TOKEN_RISK}</span>
    </div>
  )
}
