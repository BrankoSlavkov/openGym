import { useEffect, useState } from 'react'
import type { AdminUserRow } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { confirmSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import GymNewSheet from './GymNewSheet.tsx'

// Gyms (TRAINERS=on): create them, give the lead and trainer roles. Names and counts only: an
// admin runs the place, the members decide who sees their training.
/** One gym on GET /api/admin/gyms, with its leads and trainers. */
interface GymStaff {
  userId: string
  name: string
  role: string
}
interface AdminGym {
  id: string
  name: string
  contact?: string
  disabled?: boolean
  counts: { members: number }
  staff: GymStaff[]
}
interface GymsAnswer {
  gyms: AdminGym[]
  freeTrainers?: { name: string }[]
}
export default function GymsCard({ users, tick }: { users: AdminUserRow[]; tick: number }) {
  const toast = useUI((s) => s.toast)
  const openSheet = useUI((s) => s.openSheet)
  const [d, setD] = useState<GymsAnswer | null>(null)
  const load = () =>
    api<GymsAnswer>('/api/admin/gyms')
      .then(setD)
      .catch((e) => toast(e.message))
  useEffect(() => {
    void load()
  }, [tick])
  const create = () => openSheet((close) => <GymNewSheet close={close} done={load} />)
  const assign = (g: AdminGym, role: string) =>
    openSheet((close) => (
      <>
        <h3>
          {role === 'lead' ? 'Add a gym lead' : 'Add a trainer'} to {g.name}
        </h3>
        <div {...sx(null, adm.lead)}>
          {role === 'lead'
            ? 'A gym lead sees the trainers and the names of members who joined, and only what each member shares with the lead row.'
            : 'A trainer sees only the members who connected to them, and only what each one shares.'}
        </div>
        <div className="list">
          {users
            .filter((u) => !u.disabled && !g.staff.some((s) => s.userId === u.id && s.role === role))
            .map((u) => (
              <div
                key={u.id}
                className="item"
                onClick={() =>
                  api('/api/admin/gyms/staff', {
                    method: 'POST',
                    body: JSON.stringify({ gymId: g.id, userId: u.id, role }),
                  })
                    .then(() => {
                      toast(u.name + ' added')
                      close()
                      void load()
                    })
                    .catch((e) => toast(e.message))
                }
              >
                <div className="grow">
                  <div className="tt">{u.name}</div>
                </div>
                <Icon name="plus" className="chev" />
              </div>
            ))}
        </div>
      </>
    ))
  const remove = (g: AdminGym, s: GymStaff) =>
    confirmSheet({
      title: 'Take ' + s.name + '’s ' + (s.role === 'lead' ? 'gym lead' : 'trainer') + ' role?',
      message: 'Whatever members shared through this role stops at once. It comes back if you give the role back.',
      confirmText: 'Take it away',
      danger: true,
      onConfirm: () =>
        api('/api/admin/gyms/staff', {
          method: 'POST',
          body: JSON.stringify({ gymId: g.id, userId: s.userId, role: s.role, on: false }),
        })
          .then(() => {
            toast('Role removed')
            void load()
          })
          .catch((e) => toast(e.message)),
    })
  const toggle = (g: AdminGym) =>
    confirmSheet({
      title: (g.disabled ? 'Switch ' : 'Pause ') + g.name + '?',
      message: g.disabled
        ? 'Its lead and trainers see what members share again.'
        : 'Its lead and trainers see nothing until you switch it back on. Nothing is deleted.',
      confirmText: g.disabled ? 'Switch on' : 'Pause',
      danger: !g.disabled,
      onConfirm: () =>
        api('/api/admin/gyms/update', { method: 'POST', body: JSON.stringify({ id: g.id, disabled: !g.disabled }) })
          .then(load)
          .catch((e) => toast(e.message)),
    })
  return (
    <div className="card">
      <div className="row between">
        <h2 style={{ margin: 0 }}>Gyms</h2>
        <Button variant="primary" size="sm" onClick={create} icon="plus">
          New gym
        </Button>
      </div>
      <div {...sx(null, adm.lead)}>
        Studios on this server, with their leads and trainers. Members connect with a trainer’s code and choose what
        each side sees; you never see that here.
      </div>
      {d && !d.gyms.length && (
        <div {...sx(null, adm.empty)}>No gyms yet. A gym gives trainers a home and members a gym lead.</div>
      )}
      {(d?.gyms || []).map((g) => (
        <div
          key={g.id}
          style={{ padding: '10px 0', borderBottom: 'var(--hair) solid var(--sep)', opacity: g.disabled ? 0.6 : 1 }}
        >
          <div className="row between">
            <div className="small" style={{ fontWeight: 600 }}>
              {g.name} {g.disabled && <span {...sx('adm-pill', ...pill('bad'))}>paused</span>}
            </div>
            <span className="small muted">{g.counts.members} members</span>
          </div>
          {g.contact && (
            <div className="dim" style={{ fontSize: 'var(--fs-caption2)' }}>
              {g.contact}
            </div>
          )}
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '6px 0' }}>
            {g.staff.map((s) => (
              <button
                key={s.userId + s.role}
                {...sx('adm-pill', ...pill())}
                onClick={() => remove(g, s)}
                aria-label={'remove ' + s.name}
              >
                {s.name} · {s.role === 'lead' ? 'lead' : 'trainer'} ✕
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button className="btn xs" onClick={() => assign(g, 'lead')}>
              Add lead
            </button>
            <button className="btn xs" onClick={() => assign(g, 'trainer')}>
              Add trainer
            </button>
            <button className="btn xs" onClick={() => toggle(g)}>
              {g.disabled ? 'Switch on' : 'Pause'}
            </button>
          </div>
        </div>
      ))}
      {d?.freeTrainers?.length ? (
        <div {...sx(null, adm.hint)} style={{ marginTop: 10 }}>
          Free trainers: {d.freeTrainers.map((f) => f.name).join(', ')}
        </div>
      ) : null}
    </div>
  )
}
