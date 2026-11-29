/** @jsxImportSource @solidjs/web */
import { createEffect, createSignal, For, Show } from 'solid-js'
import { openSolidSheet } from '../../shell/solid-sheet.ts'

import type { AdminUserRow } from '../../generated/models/index.ts'
import { useUI } from '../../store/useUI.ts'
import { getAdminGyms, setAdminGymStaff, updateAdminGym } from '../../data/admin.solid.ts'
import { readFresh } from '../../data/session.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm, pill } from '../Admin.styles.ts'
import GymNewSheet from './GymNewSheet.solid.tsx'

// Gyms (TRAINERS=on): create them, give the lead and trainer roles. Names and counts only: an
// admin runs the place, the members decide who sees their training.
import type { AdminGym, GymStaff, GymsAnswer } from './types.ts'
export default function GymsCard(props: { users: AdminUserRow[]; tick: number }) {
  const toast = useUI.getState().toast

  const [d, setD] = createSignal<GymsAnswer | null>(null)
  const load = () =>
    readFresh(getAdminGyms)
      .then(setD)
      .catch((e) => toast(e.message))
  createEffect(
    () => props.tick,
    () => {
      void load()
    },
  )
  const create = () => openSolidSheet((close) => <GymNewSheet close={close} done={load} />)
  const assign = (g: AdminGym, role: string) =>
    openSolidSheet((close) => (
      <>
        <h3>
          {role === 'lead' ? 'Add a gym lead' : 'Add a trainer'} to {g.name}
        </h3>
        <div {...sx(null, adm.lead)}>
          {role === 'lead'
            ? 'A gym lead sees the trainers and the names of members who joined, and only what each member shares with the lead row.'
            : 'A trainer sees only the members who connected to them, and only what each one shares.'}
        </div>
        <div class="list">
          <For
            each={props.users.filter(
              (u) => u.id && !u.disabled && !g.staff.some((s) => s.userId === u.id && s.role === role),
            )}
            keyed={(u) => u.id}
          >
            {(u) => (
              <div
                class="item"
                onClick={() =>
                  setAdminGymStaff({ gymId: g.id, userId: u().id!, role })
                    .then(() => {
                      toast(u().name + ' added')
                      close()
                      void load()
                    })
                    .catch((e) => toast(e.message))
                }
              >
                <div class="grow">
                  <div class="tt">{u().name}</div>
                </div>
                <Icon name="plus" class="chev" />
              </div>
            )}
          </For>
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
        setAdminGymStaff({ gymId: g.id, userId: s.userId, role: s.role, on: false })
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
        updateAdminGym({ id: g.id, disabled: !g.disabled })
          .then(load)
          .catch((e) => toast(e.message)),
    })
  return (
    <div class="card">
      <div class="row between">
        <h2 style={{ margin: '0' }}>Gyms</h2>
        <Button variant="primary" size="sm" onClick={create} icon="plus">
          New gym
        </Button>
      </div>
      <div {...sx(null, adm.lead)}>
        Studios on this server, with their leads and trainers. Members connect with a trainer’s code and choose what
        each side sees; you never see that here.
      </div>
      <Show when={d() && !d()?.gyms.length}>
        <div {...sx(null, adm.empty)}>No gyms yet. A gym gives trainers a home and members a gym lead.</div>
      </Show>
      <For each={d()?.gyms || []} keyed={(g) => g.id}>
        {(g) => (
          <div
            style={{
              padding: '10px 0',
              'border-bottom': 'var(--hair) solid var(--sep)',
              opacity: g().disabled ? '0.6' : '1',
            }}
          >
            <div class="row between">
              <div class="small" style={{ 'font-weight': '600' }}>
                {g().name}{' '}
                <Show when={g().disabled}>
                  <span {...sx('adm-pill', ...pill('bad'))}>paused</span>
                </Show>
              </div>
              <span class="small muted">{g().counts.members} members</span>
            </div>
            <Show when={g().contact}>
              <div class="dim" style={{ 'font-size': 'var(--fs-caption2)' }}>
                {g().contact}
              </div>
            </Show>
            <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', margin: '6px 0' }}>
              <For each={g().staff} keyed={(s) => s.userId + s.role}>
                {(s) => (
                  <button
                    {...sx('adm-pill', ...pill())}
                    onClick={() => remove(g(), s())}
                    aria-label={'remove ' + s().name}
                  >
                    {s().name} · {s().role === 'lead' ? 'lead' : 'trainer'} ✕
                  </button>
                )}
              </For>
            </div>
            <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap' }}>
              <button class="btn xs" onClick={() => assign(g(), 'lead')}>
                Add lead
              </button>
              <button class="btn xs" onClick={() => assign(g(), 'trainer')}>
                Add trainer
              </button>
              <button class="btn xs" onClick={() => toggle(g())}>
                {g().disabled ? 'Switch on' : 'Pause'}
              </button>
            </div>
          </div>
        )}
      </For>
      {d()?.freeTrainers?.length ? (
        <div {...sx(null, adm.hint)} style={{ 'margin-top': '10px' }}>
          Free trainers:{' '}
          {d()
            ?.freeTrainers?.map((f) => f.name)
            .join(', ')}
        </div>
      ) : null}
    </div>
  )
}
