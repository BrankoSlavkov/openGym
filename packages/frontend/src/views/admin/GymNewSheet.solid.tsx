/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { addAdminGym } from '../../data/admin.solid.ts'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { Close } from './types.ts'

export default function GymNewSheet(props: { close: Close; done: () => void }) {
  const toast = useUI.getState().toast
  const [name, setName] = createSignal('')
  const [contact, setContact] = createSignal('')
  const save = () =>
    addAdminGym({ name: name(), contact: contact() })
      .then(() => {
        toast(name().trim() + ' created')
        props.close()
        props.done()
      })
      .catch((e) => toast(e.message))
  return (
    <>
      <h3>New gym</h3>
      <div {...sx(null, adm.lead)}>
        Members see the name and the contact on the screen where they agree to share, so put who is responsible for
        their data and how to reach them.
      </div>
      <input
        class="field"
        placeholder="Name, e.g. FitBox Bülach"
        value={name()}
        maxlength={60}
        onInput={(e) => setName(e.currentTarget.value)}
        aria-label="gym name"
      />
      <div style={{ height: '8px' }} />
      <input
        class="field"
        placeholder="Responsible, e.g. FitBox GmbH, privacy@fitbox.ch"
        value={contact()}
        maxlength={200}
        onInput={(e) => setContact(e.currentTarget.value)}
        aria-label="data protection contact"
      />
      <div style={{ height: '12px' }} />
      <Button variant="primary" disabled={!name().trim()} onClick={save}>
        Create gym
      </Button>
    </>
  )
}
