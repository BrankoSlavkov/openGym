// "What the Coach sees" (Coach menu): the categories every answer is
// built from, the ones each person switches on or off (api/coach/core/categories.js
// OPTIONAL_CATEGORIES, stored in S.coach.share), and whether the Coach may search the web.
import { useStore } from '../store/useStore.ts'
import { CATEGORY_TEXT, OPTIONAL_TEXT, emptyCoach } from '../lib/coach.ts'
import { DATA_CATEGORIES, OPTIONAL_CATEGORIES, shareOf } from '../../../api/coach/core/categories.ts'

import { Section, Row, Switch } from './ui.tsx'
import * as stylex from '@stylexjs/stylex'
import { ob } from '../coach.styles.ts'
import type { GetConfig200 } from '../generated/models/index.ts'

type OptionalCategory = (typeof OPTIONAL_CATEGORIES)[number]['id']

/** Whether web research can be offered here, and if not, why not (null when it can). */
function webBlocker(config: GetConfig200 | null | undefined) {
  return config?.coach?.web ? null : 'Your server’s admin hasn’t switched this on.'
}

export function CoachSeesSection() {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const config = useStore((s) => s.config)
  const share = shareOf(S)
  const set = (id: OptionalCategory, on: boolean) =>
    update((s) => {
      s.coach = s.coach || emptyCoach()
      s.coach.share = { ...(s.coach.share || {}), [id]: on }
    })
  const blocked = webBlocker(config)
  return (
    <>
      <h3>What the Coach sees</h3>
      <Section title="Always" footer="The Coach needs these to plan anything at all.">
        {DATA_CATEGORIES.map((k) => {
          const [title, sub] = CATEGORY_TEXT[k]?.() || [k, '']
          return <Row key={k} icon="check" iconTint="var(--acc)" title={title} subtitle={sub} />
        })}
      </Section>
      <Section title="You decide" footer="Switched off, it is left out of every request from now on.">
        {OPTIONAL_CATEGORIES.map((c) => {
          const [title, sub] = OPTIONAL_TEXT[c.id]?.() || [c.id, '']
          return (
            <div key={c.id} className="row between" style={{ gap: 12, padding: '10px 12px', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 500 }}>{title}</div>
                <div className="muted small">{sub}</div>
              </div>
              <Switch checked={share[c.id]} onChange={(v) => set(c.id, v)} aria-label={title} />
            </div>
          )
        })}
      </Section>
      <Section
        title="Web research"
        footer={
          blocked || 'Your provider may charge a little per search. The pages it read are linked under its answer.'
        }
      >
        <div className="row between" style={{ gap: 12, padding: '10px 12px', alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 500 }}>Search the web</div>
            <div className="muted small">
              For questions that need facts from outside your training, like a study or a product.
            </div>
          </div>
          <Switch
            checked={S.coach?.web === true && !blocked}
            disabled={!!blocked}
            onChange={(v) =>
              update((s) => {
                s.coach = s.coach || emptyCoach()
                s.coach.web = !!v
              })
            }
            aria-label="Search the web"
          />
        </div>
      </Section>
    </>
  )
}

/** The switchable categories as rows, for the consent screen. */
export function OptionalRows() {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const share = shareOf(S)
  const set = (id: OptionalCategory, on: boolean) =>
    update((s) => {
      s.coach = s.coach || emptyCoach()
      s.coach.share = { ...(s.coach.share || {}), [id]: on }
    })
  return OPTIONAL_CATEGORIES.map((c) => {
    const [title, sub] = OPTIONAL_TEXT[c.id]?.() || [c.id, '']
    return (
      <div key={c.id} {...stylex.props(ob.consentRow)}>
        <Switch checked={share[c.id]} onChange={(v) => set(c.id, v)} aria-label={title} />
        <div {...stylex.props(ob.consentBody)}>
          <b {...stylex.props(ob.consentTitle)}>{title}</b>
          <span {...stylex.props(ob.consentText)}>{sub}</span>
        </div>
      </div>
    )
  })
}
