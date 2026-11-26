/** @jsxImportSource @solidjs/web */
// "What the Coach sees" (Coach menu), in Solid (migration-plan.md, C6; the React one in CoachSees.tsx
// stays for the React Coach menu until D6): the categories every answer is built from, the ones each
// person switches on or off (api/coach/core/categories.ts OPTIONAL_CATEGORIES, stored in
// S.coach.share), and whether the Coach may search the web. The writes are coach-sees-core.ts.
import { createMemo, For } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { CATEGORY_TEXT, OPTIONAL_TEXT } from '../lib/coach.ts'
import { DATA_CATEGORIES, OPTIONAL_CATEGORIES, shareOf } from '../../../api/coach/core/categories.ts'
import { Row, Section, Switch } from './ui.solid.ts'
import { sameShare, setShare, setWeb, webBlocker } from './coach-sees-core.ts'

const rowStyle = { gap: '12px', padding: '10px 12px', 'align-items': 'flex-start' }

export default function CoachSeesSection() {
  const share = useStore.select((s) => shareOf(s.S), sameShare)
  const webOn = useStore.select((s) => s.S.coach?.web === true)
  const blocked = useStore.select((s) => webBlocker(s.config))
  const categories = createMemo(() => DATA_CATEGORIES.map((k) => CATEGORY_TEXT[k]?.() || [k, '']))
  return (
    <>
      <h3>What the Coach sees</h3>
      <Section title="Always" footer="The Coach needs these to plan anything at all.">
        <For each={categories()}>{(t) => <Row icon="check" iconTint="var(--acc)" title={t[0]} subtitle={t[1]} />}</For>
      </Section>
      <Section title="You decide" footer="Switched off, it is left out of every request from now on.">
        <For each={OPTIONAL_CATEGORIES}>
          {(c) => {
            const text = () => OPTIONAL_TEXT[c.id]?.() || [c.id, '']
            return (
              <div class="row between" style={rowStyle}>
                <div style={{ 'min-width': '0' }}>
                  <div style={{ 'font-weight': '500' }}>{text()[0]}</div>
                  <div class="muted small">{text()[1]}</div>
                </div>
                <Switch checked={share()[c.id]} onChange={(v) => setShare(c.id, v)} aria-label={text()[0]} />
              </div>
            )
          }}
        </For>
      </Section>
      <Section
        title="Web research"
        footer={
          blocked() || 'Your provider may charge a little per search. The pages it read are linked under its answer.'
        }
      >
        <div class="row between" style={rowStyle}>
          <div style={{ 'min-width': '0' }}>
            <div style={{ 'font-weight': '500' }}>Search the web</div>
            <div class="muted small">
              For questions that need facts from outside your training, like a study or a product.
            </div>
          </div>
          <Switch
            checked={webOn() && !blocked()}
            disabled={!!blocked()}
            onChange={(v) => setWeb(v)}
            aria-label="Search the web"
          />
        </div>
      </Section>
    </>
  )
}
