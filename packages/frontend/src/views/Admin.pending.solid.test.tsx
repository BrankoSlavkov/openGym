/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { action } from 'solid-js'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import AdminOidc from '../components/AdminOidc.solid.tsx'
import { buttonIn } from '../components/sheets/top-sheet.test-util.ts'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import ReasonSheet from './admin/ReasonSheet.solid.tsx'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

let mounted: TestRoot | undefined
function mount(view: Parameters<TestRoot['render']>[0]) {
  const host = document.body.appendChild(document.createElement('div'))
  const root = mountRoot(host)
  mounted = root
  interact(() => root.render(view))
  return host
}

afterEach(() => {
  interact(() => mounted?.unmount())
  useStore.setState({ user: null, config: null })
  document.body.replaceChildren()
})

it('disables identity-provider checking until the provider answers', async () => {
  let release!: (value: unknown) => void
  const reply = new Promise((resolve) => {
    release = resolve
  })
  vi.mocked(apiClient).mockReset()
  vi.mocked(apiClient).mockResolvedValueOnce({ label: 'Fixture SSO' }).mockReturnValueOnce(reply)
  useStore.setState({ user: { id: 'fixture-admin' }, config: { oidc: { label: 'Fixture SSO' } } })
  const host = mount(() => <AdminOidc />)
  try {
    interact(() => requiredTestValue(buttonIn(host, 'Check now')).click())
    expect(buttonIn(host, 'Checking…')?.disabled).toBe(true)
  } finally {
    await interactAsync(() => release({ label: 'Fixture SSO', reachable: true, keys: 1 }))
  }
  expect(buttonIn(host, 'Check now')?.disabled).toBe(false)
})

it('disables moderation confirmation while the mutation is in flight', async () => {
  let release!: () => void
  const reply = new Promise<void>((resolve) => {
    release = resolve
  })
  const save = action(function* () {
    yield reply
  })
  const host = mount(() => (
    <ReasonSheet title="Hide fixture item?" lead="" confirm="Hide" optional onDone={save} close={() => {}} />
  ))
  const button = requiredTestValue(buttonIn(host, 'Hide'))
  try {
    interact(() => button.click())
    expect(button.disabled).toBe(true)
  } finally {
    await interactAsync(() => release())
  }
})
