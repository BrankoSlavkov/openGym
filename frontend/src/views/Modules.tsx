// Settings → Modules (v1.4.4): whole feature areas on and off (lib/modules.js has the rules).
//
// A preset row on top (Just training, Training and body, Everything, or Custom once the switches
// below make a mix of their own), then one row per module in three groups, each with its switch.
// Off hides; it never deletes. A module that is connected to something (webhooks, scheduled
// Coach reviews) says what pauses and asks once before it goes off.
import type { ModuleChoices, ModuleId, ModuleState, PresetId } from '../lib/modules.ts'
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'

import { DEMO } from '../lib/demo.ts'

import { api } from '../lib/api.ts'
import { libraryOn } from '../lib/shared-api.ts'
import {
  MODULES,
  GROUPS,
  PRESETS,
  isOn,
  presetOf,
  presetModules,
  applyPreset,
  setModule,
  turnedOff,
} from '../lib/modules.ts'

import { moduleCopy, groupCopy, presetCopy } from '../lib/modules-copy.ts'
import { confirmSheet } from '../sheets.tsx'
import { Section, Row, SelectRow, Switch } from '../components/ui.tsx'

/* What is connected right now, read once when the page opens. Each answer is a promise that never
   rejects: a check that fails counts as nothing connected, and the switch simply goes off. */
interface Connections {
  webhooks?: number
  coach?: boolean
}

function useConnections(): Connections {
  const S = useStore((s) => s.S)
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const [found, setFound] = useState<Connections>({})
  useEffect(() => {
    let gone = false
    const put = (patch: Connections) => {
      if (!gone) setFound((f) => ({ ...f, ...patch }))
    }

    if (user && !DEMO) {
      if ((config?.integrations?.providers || []).includes('webhook')) {
        api<{ connections?: { provider: string; paused?: boolean }[] }>('/api/integrations')
          .then((d) => {
            const n = (d?.connections || []).filter((c) => c.provider === 'webhook' && !c.paused).length
            if (n) put({ webhooks: n })
          })
          .catch(() => {})
      }
    }
    return () => {
      gone = true
    }
  }, [user, config]) // eslint-disable-line react-hooks/exhaustive-deps
  const cadence = S.coach?.cadence
  return { ...found, coach: !!S.coach?.consent?.agreedAt && !!cadence && cadence !== 'off' }
}

/** The sentence per module that is connected, for the modules about to go off. */
export function connectionNotes(ids: readonly string[], conn: Connections): string[] {
  const out: string[] = []
  for (const id of ids) {
    if (id === 'integrations' && conn.webhooks)
      out.push('Your webhooks stop sending while Integrations is off. They stay set up.')
    if (id === 'coach' && conn.coach)
      out.push('Scheduled Coach reviews take a break while the AI Coach is off. Your setup and chats stay.')
  }
  return out
}

export default function ModulesPage() {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const conn = useConnections()
  const preset = presetOf(S)

  // Applies a change, after one question when it pauses something that is connected.
  const change = (next: ModuleChoices, title: string, apply: (state: ModuleState) => void) => {
    const notes = connectionNotes(turnedOff(S, next), conn)
    if (!notes.length) {
      update(apply)
      return
    }
    confirmSheet({
      title,
      message: notes.map((n, i) => (
        <p key={i} style={{ margin: i ? '8px 0 0' : 0 }}>
          {n}
        </p>
      )),
      confirmText: 'Switch off',
      onConfirm: () => update(apply),
    })
  }
  const mc = moduleCopy(),
    gc = groupCopy(),
    pc = presetCopy()
  const pickPreset = (id: PresetId | 'custom') => {
    if (id === 'custom' || id === preset) return
    const next = presetModules(id)
    if (!next) return
    const off = turnedOff(S, next)
    change(next, off.length === 1 && off[0] ? `Switch off ${mc[off[0]][0]}?` : 'Switch these off?', (s) =>
      applyPreset(s, id),
    )
  }
  const flip = (id: ModuleId, on: boolean) => {
    if (on) {
      update((s: ModuleState) => setModule(s, id, true))
      return
    }
    change({ [id]: false }, `Switch off ${mc[id][0]}?`, (s) => setModule(s, id, false))
  }

  const options = [
    ...PRESETS.map((p) => ({ value: p.id, label: pc[p.id][0], subtitle: pc[p.id][1] })),
    { value: 'custom' as const, label: 'Custom', subtitle: 'Your own mix. Flip the switches below.' },
  ]
  // Community only where the server has a library (LIBRARY=on): elsewhere it would switch nothing.
  const libOn = useStore((st) => libraryOn(st.config, st.user))
  const shown = MODULES.filter((m) => m.id !== 'community' || libOn)
  return (
    <div className="modules">
      <p className="sect-f modules-intro">
        Switch off what you don’t use. Nothing gets deleted: switch it back on and it’s all still there.
      </p>
      <Section
        footer={
          preset === 'custom' ? `${shown.filter((m) => isOn(S, m.id)).length} of ${shown.length} modules on.` : null
        }
      >
        <SelectRow
          icon="slider"
          iconTint="var(--blue)"
          title="Start from"
          sheetTitle="Modules"
          value={preset}
          onChange={pickPreset}
          options={options}
        />
      </Section>
      {GROUPS.map((g, gi) => (
        <Section
          key={g.id}
          title={gc[g.id]}
          footer={
            gi === GROUPS.length - 1
              ? 'Logging, plans, history, the exercise library and the basic stats are always on.'
              : null
          }
        >
          {shown
            .filter((m) => m.group === g.id)
            .map((m) => (
              <Row
                key={m.id}
                icon={m.icon}
                iconTint={m.tint}
                title={mc[m.id][0]}
                subtitle={mc[m.id][1]}
                className="module-row"
                tour={'module-' + m.id}
              >
                <Switch aria-label={mc[m.id][0]} checked={isOn(S, m.id)} onChange={(v) => flip(m.id, v)} />
              </Row>
            ))}
        </Section>
      ))}
    </div>
  )
}
