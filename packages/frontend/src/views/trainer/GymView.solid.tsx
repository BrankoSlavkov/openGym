/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { componentStyles } from '../Trainer.styles.ts'
import { sx } from '../../solid/sx.ts'
import { styles } from '../Trainer.styles.ts'
import { createSignal, createMemo, onSettled, onCleanup, For, Show } from 'solid-js'
import { readGym, type GymOverview, type Person } from '../../components/trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { todayISO } from '../../lib/format.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { loadGymOverview, setGymTrainer } from '../../data/trainer.solid.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import { Section, Row, Button, SearchField, TextField } from '../../components/ui.solid.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Avatar } from '../../components/trainer-member/Avatar.solid.tsx'
import { FlagPill } from '../../components/trainer-member/FlagPill.solid.tsx'
import { GymCodeSheet } from '../../components/trainer-sheets/GymCodeSheet.solid.tsx'
import type { Openable } from './model.ts'
import { metaLine } from './model.ts'

// The gym lead's view: the gym's trainers and every member who joined, with what each lets the lead see.
export function GymView(props: { gymId: string; openMember: (m: Openable) => void }) {
  const toast = useUI.getState().toast

  const [g, setG] = createSignal<GymOverview | null>(null)
  const [who, setWho] = createSignal('')
  const [trainer, setTrainer] = createSignal('all')
  const [add, setAdd] = createSignal('')
  let active = true
  let version = 0
  onCleanup(() => {
    active = false
  })
  const load = () => {
    if (!active) return
    const request = ++version
    return loadGymOverview(props.gymId)
      .then((r) => {
        if (active && request === version) setG(readGym(r))
      })
      .catch((e) => {
        if (active && request === version) toast(trainerError(e))
      })
  }
  onSettled(() => {
    void load()
  })
  const today = createMemo(() => g()?.today || todayISO())
  const members = createMemo(() =>
    (g()?.members ?? []).filter(
      (m) =>
        (trainer() === 'all' ||
          (trainer() === 'none' ? !m.trainers.length : m.trainers.some((x) => x.id === trainer()))) &&
        (!who().trim() || m.member.name.toLowerCase().includes(who().trim().toLowerCase())),
    ),
  )
  const openCode = () => {
    const gym = g()?.gym
    if (gym) openSolidSheet((close) => <GymCodeSheet gym={gym} close={close} />)
  }
  const addTrainer = () =>
    setGymTrainer({ gymId: props.gymId, user: add().trim(), on: true })
      .then((r) => {
        const added = r.trainer
        toast(`${added && typeof added === 'object' && 'name' in added ? String(added.name) : ''} trains here now`)
        setAdd('')
        void load()
      })
      .catch((e) => toast(trainerError(e)))
  const remove = (tr: Person) =>
    confirmSheet({
      title: `Take ${tr.name} off ${g()?.gym.name}?`,
      message: 'Their members here pause at once and get 30 days to keep training with them privately.',
      confirmText: 'Remove',
      danger: true,
      onConfirm: () =>
        setGymTrainer({ gymId: props.gymId, user: tr.id, on: false })
          .then(() => {
            toast('Done')
            void load()
          })
          .catch((e) => toast(trainerError(e))),
    })
  return (
    <Show when={g()} fallback={<p class="muted small tr-pad">Loading…</p>}>
      {(gym) => (
        <div class="tr-list">
          <div class="hdr">
            <div>
              <h1>{gym().gym.name}</h1>
              <div class="sub">{`Members: ${gym().members.length} · Trainers: ${gym().trainers.length}`}</div>
            </div>
            <div class="hdr-actions">
              <button class="iconbtn" onClick={openCode} aria-label="Gym join code">
                <Icon name="qr" />
              </button>
            </div>
          </div>
          <Section
            title="Trainers"
            footer="Add a trainer by the account id from their Settings. Members still decide what each trainer sees."
          >
            <For each={gym().trainers}>
              {(tr) => (
                <Row icon="personCircle" iconTint="var(--acc)" title={tr.name} subtitle={`Members: ${tr.members}`}>
                  <Button size="xs" variant="plain" class="tr-danger" onClick={() => remove(tr)}>
                    Remove
                  </Button>
                </Row>
              )}
            </For>
            <div class={sx('tr-add', componentStyles.trAdd).class}>
              <TextField
                value={add()}
                onInput={(e) => setAdd(e.currentTarget.value)}
                placeholder="Account id"
                aria-label="Account id"
                autocapitalize="off"
                spellcheck={false}
              />
              <Button size="sm" variant="tinted" disabled={!add().trim()} onClick={addTrainer}>
                Add
              </Button>
            </div>
          </Section>
          <SearchField
            value={who()}
            onInput={(e) => setWho(e.currentTarget.value)}
            onClear={() => setWho('')}
            placeholder="Search members"
            aria-label="Search members"
          />
          <Show when={gym().trainers.length > 0}>
            <div class="tr-chips" role="group" aria-label="Filter by trainer">
              <For each={[{ id: 'all', name: 'All' }, ...gym().trainers, { id: 'none', name: 'No trainer' }]}>
                {(x) => (
                  <button
                    class={'chip nocap' + (trainer() === x.id ? ' on' : '')}
                    aria-pressed={trainer() === x.id ? 'true' : 'false'}
                    onClick={() => setTrainer(x.id)}
                  >
                    {x.name}
                  </button>
                )}
              </For>
            </div>
          </Show>
          <div class={sx('tr-rows', styles.trRows).class}>
            <For each={members()}>
              {(m) => (
                <div class="tr-row">
                  <button
                    class="tr-row-b"
                    disabled={!m.sharesWithLead}
                    onClick={() => props.openMember({ member: m.member })}
                  >
                    <Avatar id={m.member.id} name={m.member.name} />
                    <span class={sx('tr-row-m', styles.trRowM).class}>
                      <span class={sx('tr-row-t', styles.trRowT).class}>{m.member.name}</span>
                      <span class={sx('tr-row-s', styles.trRowS).class}>
                        {[
                          m.trainers.map((x) => x.name).join(', ') || 'No trainer',
                          m.sharesWithLead ? metaLine(m.summary, today()) : 'Shares nothing with you',
                        ].join(' · ')}
                      </span>
                      <Show when={(m.summary?.flags || []).length > 0}>
                        <span class="tr-flags">
                          <For each={m.summary?.flags || []}>{(f) => <FlagPill f={f} />}</For>
                        </span>
                      </Show>
                    </span>
                    <Show when={m.sharesWithLead}>
                      <Icon name="chevronRight" class="tr-row-c" />
                    </Show>
                  </button>
                </div>
              )}
            </For>
            <Show when={!members().length}>
              <p class="tr-empty">
                {gym().members.length
                  ? 'Nobody here with that. Try another filter.'
                  : 'Nobody joined yet. The join code is up top.'}
              </p>
            </Show>
          </div>
        </div>
      )}
    </Show>
  )
}
