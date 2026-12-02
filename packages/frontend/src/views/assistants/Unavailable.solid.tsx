/** @jsxImportSource @solidjs/web */
// "Use your subscription" where no assistant could reach this openGym (migration-plan.md, C6; was
// Unavailable in Assistants.tsx): honest about why nothing here can work yet, and what does work
// right now instead.
import { useStore } from '../../store/useStore.ts'
import { nav } from '../../lib/nav.ts'
import { SELF_HOSTING_DOCS } from '../../lib/assistants.ts'
import { sx } from '../../solid/sx.ts'
import Icon from '../../components/Icon.solid.tsx'
import { Row, Section } from '../../components/ui.solid.ts'
import { x } from './assistants.styles.ts'
import { openTab } from './open-tab.ts'

export default function Unavailable() {
  const why = useStore.select((s) =>
    !s.user
      ? 'Sign in first: the assistant connects to your profile on this server.'
      : s.config == null
        ? 'Loading…'
        : 'Connectors are switched off on this server. Its admin adds COMPOSE_PROFILES=mcp and MCP=on to the .env and restarts it.',
  )
  const setup = () => nav('/coach')
  return (
    <>
      <div {...sx(null, x.none)} role="note">
        <Icon name="info" {...sx(null, x.noneIcon)} />
        <p {...sx(null, x.noneText)}>{why()}</p>
      </div>
      <Section
        title="What works right now"
        footer="These run the RepLedger Coach with an AI of your choice. Nothing goes through a server of ours."
      >
        <Row
          icon="sparkles"
          iconTint="var(--indigo)"
          title="Sign in with OpenRouter"
          subtitle="One sign-in for Claude, GPT, Gemini and more"
          accessory="chevron"
          onClick={setup}
        />
        <Row
          icon="key"
          iconTint="var(--orange)"
          title="Use an API key"
          subtitle="Got Claude Max? Your plan includes monthly API credits for a key."
          accessory="chevron"
          onClick={setup}
        />
        <Row
          icon="house"
          iconTint="var(--teal)"
          title="A model on your network"
          subtitle="Ollama or LM Studio at home, nothing leaves your Wi-Fi"
          accessory="chevron"
          onClick={setup}
        />
        <Row
          icon="rocket"
          iconTint="var(--purple)"
          title="Run your own RepLedger server"
          subtitle="Then the connectors work too. About ten minutes with Docker."
          accessory="chevron"
          onClick={() => openTab(SELF_HOSTING_DOCS)}
        />
      </Section>
    </>
  )
}
