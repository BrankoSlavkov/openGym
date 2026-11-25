import { useState } from 'react'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { Close } from './types.ts'

export default function GymNewSheet({ close, done }: { close: Close; done: () => void }) {
  const toast = useUI((s) => s.toast)
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const save = () =>
    api('/api/admin/gyms/new', { method: 'POST', body: JSON.stringify({ name, contact }) })
      .then(() => {
        toast(name.trim() + ' created')
        close()
        done()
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
        className="field"
        placeholder="Name, e.g. FitBox Bülach"
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        aria-label="gym name"
      />
      <div style={{ height: 8 }} />
      <input
        className="field"
        placeholder="Responsible, e.g. FitBox GmbH, privacy@fitbox.ch"
        value={contact}
        maxLength={200}
        onChange={(e) => setContact(e.target.value)}
        aria-label="data protection contact"
      />
      <div style={{ height: 12 }} />
      <Button variant="primary" disabled={!name.trim()} onClick={save}>
        Create gym
      </Button>
    </>
  )
}
