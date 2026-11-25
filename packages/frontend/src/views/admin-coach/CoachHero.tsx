import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { Patch } from './types.ts'

// Off = a quiet, optional feature: one clean pitch and one button, no half-dimmed controls.
export default function CoachHero({ busy, patch }: { busy: boolean; patch: Patch }) {
  return (
    <div className="card">
      <div {...sx(null, adm.hero)}>
        <div {...sx(null, adm.heroAvatar)}>
          <Icon name="sparkles" />
        </div>
        <h2 {...sx(null, adm.heroTitle)}>AI Coach</h2>
        <p {...sx(null, adm.heroText)}>
          An optional coach that designs training plans and reviews what people actually log. Off right now, so nobody
          sees it anywhere in the app.
        </p>
        <div {...sx(null, adm.heroFeats)}>
          <div {...sx(null, adm.heroFeat)}>
            <Icon name="key" {...sx(null, adm.heroFeatIcon)} />
            <span {...sx(null, adm.heroFeatText)}>
              <b {...sx(null, adm.heroFeatTitle)}>Bring any AI.</b> An API key from Anthropic, OpenAI or Gemini, or a
              free local model via Ollama.
            </span>
          </div>
          <div {...sx(null, adm.heroFeat)}>
            <Icon name="chat" {...sx(null, adm.heroFeatIcon)} />
            <span {...sx(null, adm.heroFeatText)}>
              <b {...sx(null, adm.heroFeatTitle)}>Or skip the key.</b> With <code>MCP=on</code> everyone can add openGym
              to the Claude, ChatGPT or Gemini they already pay for: Settings, Use your subscription.
            </span>
          </div>
          <div {...sx(null, adm.heroFeat)}>
            <Icon name="shield" {...sx(null, adm.heroFeatIcon)} />
            <span {...sx(null, adm.heroFeatText)}>
              <b {...sx(null, adm.heroFeatTitle)}>Private by design.</b> A strict allowlist decides what leaves; every
              change needs the user's yes and can be undone.
            </span>
          </div>
          <div {...sx(null, adm.heroFeat)}>
            <Icon name="person" {...sx(null, adm.heroFeatIcon)} />
            <span {...sx(null, adm.heroFeatText)}>
              <b {...sx(null, adm.heroFeatTitle)}>Each user decides.</b> Turning it on only makes the Coach available;
              every person consents for themselves.
            </span>
          </div>
        </div>
        <Button
          {...sx(null, adm.heroBtn)}
          variant="primary"
          icon="sparkles"
          disabled={busy}
          onClick={() => patch({ enabled: true })}
        >
          Set up the Coach
        </Button>
      </div>
    </div>
  )
}
