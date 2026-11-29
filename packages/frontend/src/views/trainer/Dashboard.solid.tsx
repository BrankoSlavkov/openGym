/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../Trainer.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Trainer.styles.ts'
import { createSignal, createMemo, onSettled, onCleanup, untrack, Show } from 'solid-js'
import {
  readMembers,
  readOverview,
  type TrainerMembersList,
  type TrainerOverview,
} from '../../components/trainer-types.ts'
import { nav } from '../../lib/nav.ts'
import { useUI } from '../../store/useUI.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { sessionSignal } from '../../data/session.solid.ts'
import { loadTrainerOverview, loadTrainerMembers } from '../../data/trainer.solid.ts'
import { Segmented } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { MemberList } from './MemberList.solid.tsx'
import { GymView } from './GymView.solid.tsx'
import { Detail } from './Detail.solid.tsx'
import type { Openable } from './model.ts'

// Held for this visit of the dashboard only (never stored): going from the list to a member and
// back does not fetch the list again for a few seconds.
const listCache = new WeakMap<
  AbortSignal,
  { trainer: boolean; at: number; list: TrainerMembersList; overview: TrainerOverview | null }
>()

const CACHE_MS = 15000

function createWide() {
  const q = '(min-width: 1000px)'
  const get = () => {
    try {
      return !!window.matchMedia?.(q).matches
    } catch {
      return false
    }
  }
  const [wide, setWide] = createSignal(get())
  onSettled(() => {
    let found: MediaQueryList | null | undefined
    try {
      found = window.matchMedia?.(q)
    } catch {
      found = null
    }
    const m = found
    if (!m?.addEventListener) return
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  })
  return wide
}

export function Dashboard(props: { trainer: boolean; id?: string; gym: string | null }) {
  const toast = useUI.getState().toast
  const wide = createWide()
  const account = sessionSignal()
  const trainer = untrack(() => props.trainer)
  const entry = listCache.get(account)
  const cached = entry?.trainer === trainer && Date.now() - entry.at < CACHE_MS ? entry : null
  const [list, setList] = createSignal<TrainerMembersList | null>(cached?.list ?? null)
  const [overview, setOverview] = createSignal<TrainerOverview | null>(cached?.overview ?? null)
  const [loading, setLoading] = createSignal(false)
  const [selected, setSelected] = createSignal<string[]>([])
  let active = true
  let revision = 0
  onCleanup(() => {
    active = false
  })
  const load = () => {
    // A disconnect can leave this route before the reload comes back.
    listCache.delete(account)
    if (!active) return
    const request = ++revision
    const current = () => active && !account.aborted && request === revision
    setLoading(true)
    Promise.all([
      loadTrainerMembers().then(readMembers),
      trainer ? loadTrainerOverview().then(readOverview, () => null) : Promise.resolve(null),
    ])
      .then(([result, o]) => {
        if (!current()) return
        const l = trainer ? result : { ...result, members: [] }
        setList(l)
        setOverview(o)
        listCache.set(account, { trainer, at: Date.now(), list: l, overview: o })
      })
      .catch((e) => {
        if (current() && trainer) toast(trainerError(e))
      })
      .finally(() => {
        if (current()) setLoading(false)
      })
  }
  onSettled(() => {
    if (!cached) load()
  })
  const gyms = createMemo(() => list()?.leads || [])
  const view = createMemo(() => props.gym || (!props.trainer && gyms()[0]?.id) || 'mine')
  const back = () => nav(props.gym ? `/trainer?gym=${props.gym}` : '/trainer')
  const open = (m: Openable) =>
    nav(`/trainer/m/${encodeURIComponent(m.member.id)}${props.gym ? `?gym=${props.gym}` : ''}`)
  const options = createMemo(() => [
    ...(props.trainer ? [{ value: 'mine', label: 'My members' }] : []),
    ...gyms().map((g) => ({ value: g.id, label: g.name })),
  ])
  return (
    <div class={['tr-dash', wide() && 'wide']}>
      <Show
        when={!wide() && props.id}
        keyed
        fallback={
          <>
            <div class="tr-col-l">
              <Show when={options().length > 1}>
                <Segmented
                  class={sx('tr-switch', styles.trSwitch).class}
                  value={view()}
                  options={options()}
                  onChange={(v) => nav(v === 'mine' ? '/trainer' : `/trainer?gym=${v}`, { replace: true })}
                />
              </Show>
              <Show
                when={view() !== 'mine' && view()}
                keyed
                fallback={
                  <MemberList
                    list={list()}
                    overview={overview()}
                    reload={load}
                    selected={selected()}
                    setSelected={setSelected}
                    openMember={open}
                    currentId={props.id}
                    loading={loading()}
                  />
                }
              >
                {(gym) => <GymView gymId={gym} openMember={open} />}
              </Show>
            </div>
            <Show when={wide()}>
              <div class="tr-col-r">
                <Show
                  when={props.id}
                  keyed
                  fallback={
                    <div class={sx('tr-placeholder', componentStyles.trPlaceholder).class}>
                      <Icon name="personCircle" />
                      <p>Pick someone on the left. You see what they chose to share, and nothing else.</p>
                    </div>
                  }
                >
                  {(id) => <Detail id={id} reloadList={load} />}
                </Show>
              </div>
            </Show>
          </>
        }
      >
        {(id) => <Detail id={id} onBack={back} reloadList={load} />}
      </Show>
    </div>
  )
}
