/** @jsxImportSource @solidjs/web */
import { componentStyles } from '../MyTrainer.styles.ts'
import { sx } from '../../solid/sx.ts'
import { createMemo, For, Show } from 'solid-js'
import { fmtDate } from '../../lib/format.ts'
import { logLine } from '../../lib/sharing-core.ts'
import { Section, Row, Button, TextField } from '../../components/ui.solid.ts'
import { changeLines } from '../../lib/trainer-core.ts'
import { ScopeRows } from './ScopeRows.solid.tsx'
import { shareLine } from './model.ts'
import { InboxCard } from './InboxCard.solid.tsx'

import { createSharingPage } from './create-sharing-page.solid.tsx'

export function SharingPage() {
  const {
    d,
    err,
    log,
    code,
    setCode,
    busy,
    inbox,
    unit,
    load,
    answer,
    undo,
    preview,
    check,
    change,
    disconnect,
    leave,
    download,
  } = createSharingPage()
  const open = createMemo(() => (inbox()?.items || []).filter((i) => i.status === 'open'))
  const undos = createMemo(() => (inbox()?.undo || []).filter((u) => u.canUndo || u.undoneAt).slice(0, 15))
  return (
    <Show
      when={d()}
      fallback={
        <Show
          when={err()}
          fallback={
            <div class="muted small" style={{ padding: '16px' }}>
              Loading…
            </div>
          }
        >
          <Section footer={err()}>
            <Row icon="reset" title="Try again" onClick={load} accessory="chevron" />
          </Section>
        </Show>
      }
    >
      {(data) => (
        <>
          <Show when={open().length > 0}>
            <Section title="For you">
              <div class={sx('tr-inbox-list', componentStyles.trInboxList).class}>
                <For each={open()}>{(i) => <InboxCard item={i} unit={unit()} onAnswer={answer} />}</For>
              </div>
            </Section>
          </Show>
          <Section
            title="Add a trainer"
            footer="Your trainer gives you a code or a QR. Nothing is shared until you say yes."
          >
            <div class="intg-field" style={{ margin: '10px 12px' }}>
              <label class="intg-label" for="trainer-code">
                Trainer or gym code
              </label>
              <TextField
                id="trainer-code"
                name="trainer-code"
                placeholder="TR-XXXXX-XXXXX"
                value={code()}
                autocomplete="off"
                autocapitalize="characters"
                spellcheck={false}
                maxlength={20}
                onInput={(e) => setCode(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') check()
                }}
              />
            </div>
            <div style={{ margin: '0 12px 12px' }}>
              <Button variant="primary" size="sm" disabled={busy() || !code().trim()} onClick={() => check()}>
                Check code
              </Button>
            </div>
          </Section>

          <For each={data().connections}>
            {(c) => {
              const name = c.trainer.name || 'A former trainer'
              const status =
                c.status === 'pending'
                  ? `Waiting for ${name} to say yes`
                  : c.paused
                    ? 'Paused for now. Nothing is shared while it is.'
                    : `Connected since ${fmtDate(new Date(c.since).toISOString().slice(0, 10))}`
              return (
                <div>
                  <Section title={c.gym ? `${name} at ${c.gym.name}` : name} footer="Changes count right away.">
                    <Row icon="personCircle" iconTint="var(--acc)" title={status} subtitle={shareLine(c.scopes)} />
                    <ScopeRows scopes={c.scopes} onChange={(s) => change(c, s)} />
                  </Section>
                  <Show when={c.lead}>
                    {(lead) => (
                      <Section
                        title={c.gym?.leads?.length ? `Gym lead (${c.gym.leads.join(', ')})` : 'Gym lead'}
                        footer="The gym lead only ever sees, never changes. Switch off what they should not see."
                      >
                        {data().leadMode === 'row' ? (
                          <ScopeRows
                            scopes={lead().scopes}
                            onChange={(s) => change(lead(), s)}
                            cap="view"
                            ceiling={c.scopes}
                          />
                        ) : (
                          <Row title={shareLine(lead().scopes)} />
                        )}
                      </Section>
                    )}
                  </Show>
                  <Section>
                    <Show when={c.status === 'active'}>
                      <Row
                        icon="magnifier"
                        iconTint="var(--blue)"
                        title={`See what ${name} sees`}
                        accessory="chevron"
                        onClick={() => preview(c)}
                      />
                    </Show>
                    <Row
                      icon="signOut"
                      iconTint="var(--red)"
                      title="Disconnect"
                      danger
                      onClick={() => disconnect(c, name)}
                    />
                  </Section>
                </div>
              )
            }}
          </For>

          <Show when={data().gyms.length > 0}>
            <Section title="Your gyms">
              <For each={data().gyms}>
                {(g) => (
                  <Row
                    icon="mapPin"
                    iconTint="var(--green)"
                    title={g.name}
                    subtitle={g.contact ? `Responsible: ${g.contact}` : null}
                    value="Leave"
                    onClick={() => leave(g)}
                  />
                )}
              </For>
            </Section>
          </Show>

          <Show when={undos().length > 0}>
            <Section
              title="What your trainers changed"
              footer="Undo puts back what was there before, on all your devices. For 30 days."
            >
              <For each={undos()}>
                {(u) => (
                  <Row
                    icon={u.accepted ? 'lightbulb' : 'pencil'}
                    iconTint={u.accepted ? 'var(--orange)' : 'var(--acc)'}
                    title={changeLines(u.summary, unit()).join(', ') || 'A change'}
                    subtitle={
                      (u.accepted
                        ? `${u.by?.name || 'A former trainer'} suggested, you took it`
                        : `By ${u.by?.name || 'A former trainer'}`) +
                      ' · ' +
                      fmtDate(new Date(u.at).toISOString().slice(0, 10))
                    }
                    value={u.undoneAt ? 'Undone' : null}
                  >
                    <Show when={!u.undoneAt}>
                      <Button size="xs" variant="tinted" icon="undo" onClick={() => undo(u)}>
                        Undo
                      </Button>
                    </Show>
                  </Row>
                )}
              </For>
            </Section>
          </Show>

          <Section title="Sharing log" footer="Only you can read this.">
            <Show when={log()?.length === 0}>
              <Row title="Nothing here yet." />
            </Show>
            <For each={(log() || []).slice(0, 30)}>
              {(e) => (
                <Row
                  title={logLine(e)}
                  subtitle={fmtDate(new Date(e.last || e.at).toISOString().slice(0, 10))}
                  value={(e.n ?? 0) > 1 ? '×' + e.n : null}
                />
              )}
            </For>
            <Row
              icon="download"
              iconTint="var(--blue)"
              title="Download my sharing record"
              subtitle="Everything this server keeps about your sharing, in one file."
              accessory="chevron"
              onClick={download}
            />
          </Section>
        </>
      )}
    </Show>
  )
}
