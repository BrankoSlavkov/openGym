/** @jsxImportSource @solidjs/web */
// "Lost access?" on the sign-in screen (#584): what to do when no device signs you in any more.
// In order of how often each one is the answer: a synced passkey, another device that is still
// signed in, a recovery code from the server's admin, and for whoever runs the server, the
// server's own command. "I have a code" opens the same redemption a device link has
// (Passkeys.tsx): a recovery code is redeemed exactly like one. In Solid (migration-plan.md, A5).
import { For } from 'solid-js'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { openDeviceLinkRedeem } from './passkeys/device-link-redeem.ts'
import Icon from './Icon.solid.tsx'
import Button from './Button.solid.tsx'

const STEPS: [string, string, string][] = [
  [
    'fingerprint',
    'Your passkey may be synced',
    'Passkeys kept in iCloud Keychain, Google Password Manager or a password manager are on your other devices too. Try “Sign in with passkey” there.',
  ],
  [
    'qr',
    'Another device still signed in?',
    'On that one, open Settings → Account → Add another device, then enter its code here with “I have a code”.',
  ],
  [
    'person',
    'Ask your admin',
    'Whoever runs your RepLedger server can make you a recovery code in the admin dashboard. Enter it with “I have a code”, and this device gets a new passkey.',
  ],
  [
    'wrench',
    'Running the server yourself?',
    'Get a recovery code for any profile, the owner’s too, on the server: docker compose exec api node recover.js "Your name"',
  ],
]

export function LostAccessSheet(props: { close: () => void }) {
  return (
    <>
      <h3>Lost access?</h3>
      <div class="muted small" style={{ 'margin-bottom': '14px', 'line-height': '1.5' }}>
        No panic: your training is safe on the server. One of these gets you back in.
      </div>
      <div style={{ display: 'grid', gap: '14px', 'margin-bottom': '18px' }}>
        <For each={STEPS}>
          {([icon, title, body]) => (
            <div class="row" style={{ gap: '12px', 'align-items': 'flex-start' }}>
              <span style={{ color: 'var(--acc-ink)', 'font-size': 'var(--fs-title3)', 'margin-top': '1px' }}>
                <Icon name={icon} />
              </span>
              <div>
                <div style={{ 'font-weight': '600', 'margin-bottom': '2px' }}>{title}</div>
                <div class="small muted" style={{ 'line-height': '1.45', 'overflow-wrap': 'anywhere' }}>
                  {body}
                </div>
              </div>
            </div>
          )}
        </For>
      </div>
      <Button
        variant="primary"
        icon="qr"
        onClick={() => {
          props.close()
          openDeviceLinkRedeem()
        }}
      >
        I have a code
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}

export const openLostAccess = () => openSolidSheet((close) => <LostAccessSheet close={close} />)
