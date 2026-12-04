/** @jsxImportSource @solidjs/web */
import { Match, Switch } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

// One line where the key is pasted, for the two providers where a key costs less than people think.
// Claude Max, Ultra and Team include monthly API credits (support.claude.com/en/articles/17154008);
// Gemini's key from AI Studio is free to start with.
export default function ProviderHint(props: { id: string | undefined }) {
  return (
    <Switch>
      <Match when={props.id === 'anthropic' || props.id === 'claude'}>
        <div {...sx(null, adm.hint, adm.tip)}>
          <Icon name="lightbulb" {...sx(null, adm.tipIcon)} />
          <span>
            <b>Got Claude Max, Ultra or Team?</b> Your plan includes monthly API credits (link the Console organisation
            once under Settings, Billing on claude.ai).{' '}
            <a
              {...sx(null, adm.tipLink)}
              href="https://platform.claude.com/settings/keys"
              target="_blank"
              rel="noopener noreferrer"
            >
              Create a key here
            </a>
            .
          </span>
        </div>
      </Match>
      <Match when={props.id === 'gemini'}>
        <div {...sx(null, adm.hint, adm.tip)}>
          <Icon name="lightbulb" {...sx(null, adm.tipIcon)} />
          <span>
            <b>A free key in a minute.</b>{' '}
            <a
              {...sx(null, adm.tipLink)}
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Google AI Studio
            </a>
            , press Create API key, copy it, then Add API key here and Test the Coach.
          </span>
        </div>
      </Match>
    </Switch>
  )
}
