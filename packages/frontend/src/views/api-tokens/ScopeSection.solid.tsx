/** @jsxImportSource @solidjs/web */
// "It can": one row per token category with what a token may do there (off, see, change directly).
// The new-token sheet and the connector's consent screen (Connect) both ask it (migration-plan.md, C5).
import { For } from 'solid-js'
import type { TokenScopes } from '../../generated/models/index.ts'
import { TOKEN_CATEGORIES, TOKEN_ICON, TOKEN_TINT, levelsOf } from '../../lib/api-tokens-core.ts'
import { categoryLabel, levelLabel } from '../../lib/sharing-labels.ts'
import { Section, SelectRow } from '../../components/ui.solid.ts'

type Level = 'off' | 'view' | 'apply'

export default function ScopeSection(props: {
  scopes: TokenScopes
  onChange: (id: (typeof TOKEN_CATEGORIES)[number]['id'], level: Level) => void
}) {
  return (
    <Section title="It can" footer="See reads. Change directly also writes, over the exact version it read.">
      <For each={TOKEN_CATEGORIES}>
        {(c) => (
          <SelectRow<Level>
            icon={TOKEN_ICON[c.id]}
            iconTint={TOKEN_TINT[c.id]}
            title={categoryLabel(c.id)}
            value={props.scopes[c.id] ?? 'off'}
            options={levelsOf(c).map((lv) => ({ value: lv, label: levelLabel(lv) }))}
            onChange={(v) => props.onChange(c.id, v)}
          />
        )}
      </For>
    </Section>
  )
}
