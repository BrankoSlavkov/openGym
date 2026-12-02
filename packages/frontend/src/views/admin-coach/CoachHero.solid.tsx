/** @jsxImportSource @solidjs/web */
import Icon from '../../components/Icon.solid.tsx'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { hero } from './CoachHero.styles.ts'
import type { Patch } from './types.ts'

// Off = a quiet, optional feature: one clean pitch and one button, no half-dimmed controls.
export default function CoachHero(props: { busy: boolean; patch: Patch }) {
  return (
    <div class="card">
      <div {...sx(null, hero.hero)}>
        <div {...sx(null, hero.heroAvatar)}>
          <Icon name="sparkles" />
        </div>
        <h2 {...sx(null, hero.heroTitle)}>AI Coach</h2>
        <p {...sx(null, hero.heroText)}>
          An optional coach that designs training plans and reviews what people actually log. Off right now, so nobody
          sees it anywhere in the app.
        </p>
        <div {...sx(null, hero.heroFeats)}>
          <div {...sx(null, hero.heroFeat)}>
            <Icon name="key" {...sx(null, hero.heroFeatIcon)} />
            <span {...sx(null, hero.heroFeatText)}>
              <b {...sx(null, hero.heroFeatTitle)}>Bring any AI.</b> An API key from Anthropic, OpenAI or Gemini, or a
              free local model via Ollama.
            </span>
          </div>
          <div {...sx(null, hero.heroFeat)}>
            <Icon name="chat" {...sx(null, hero.heroFeatIcon)} />
            <span {...sx(null, hero.heroFeatText)}>
              <b {...sx(null, hero.heroFeatTitle)}>Or skip the key.</b> With <code>MCP=on</code> everyone can add
              RepLedger to the Claude, ChatGPT or Gemini they already pay for: Settings, Use your subscription.
            </span>
          </div>
          <div {...sx(null, hero.heroFeat)}>
            <Icon name="shield" {...sx(null, hero.heroFeatIcon)} />
            <span {...sx(null, hero.heroFeatText)}>
              <b {...sx(null, hero.heroFeatTitle)}>Private by design.</b> A strict allowlist decides what leaves; every
              change needs the user's yes and can be undone.
            </span>
          </div>
          <div {...sx(null, hero.heroFeat)}>
            <Icon name="person" {...sx(null, hero.heroFeatIcon)} />
            <span {...sx(null, hero.heroFeatText)}>
              <b {...sx(null, hero.heroFeatTitle)}>Each user decides.</b> Turning it on only makes the Coach available;
              every person consents for themselves.
            </span>
          </div>
        </div>
        <Button
          {...sx(null, hero.heroBtn)}
          variant="primary"
          icon="sparkles"
          disabled={props.busy}
          onClick={() => props.patch({ enabled: true })}
        >
          Set up the Coach
        </Button>
      </div>
    </div>
  )
}
