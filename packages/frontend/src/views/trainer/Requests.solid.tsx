/** @jsxImportSource @solidjs/web */
import { createMemo, For, Show } from 'solid-js'
import { type TrainerOverview, type TrainerRequest } from '../../components/trainer-types.ts'
import { useUI } from '../../store/useUI.ts'
import { categoryLabel } from '../../lib/sharing-labels.ts'
import { trainerError } from '../../lib/trainer-core.ts'
import { answerTrainerRequest } from '../../data/trainer.solid.ts'
import { Section, Button } from '../../components/ui.solid.ts'
import { Avatar } from '../../components/trainer-member/Avatar.solid.tsx'

export function Requests(props: { overview: TrainerOverview | null; reload: () => void }) {
  const toast = useUI.getState().toast
  const reqs = createMemo(() => props.overview?.requests || [])
  const answer = (r: TrainerRequest, yes: boolean) =>
    answerTrainerRequest({ id: r.id, accept: yes })
      .then(() => {
        toast(yes ? `${r.member.name} is connected` : 'Turned down. They will not be told why.')
        props.reload()
      })
      .catch((e) => toast(trainerError(e)))
  return (
    <Show when={reqs().length}>
      <Section title="Want to connect" footer="Confirming lets you see what they ticked. Nothing else.">
        <For each={reqs()}>
          {(r) => (
            <div class="lrow tr-req">
              <Avatar id={r.member.id} name={r.member.name} size={34} />
              <span class="lrow-m">
                <span class="lrow-t">{r.member.name}</span>
                <span class="lrow-s">
                  {Object.entries(r.scopes || {})
                    .filter(([, v]) => v !== 'off')
                    .map(([k]) => categoryLabel(k))
                    .join(', ')}
                </span>
              </span>
              <Button size="xs" variant="tinted" onClick={() => answer(r, true)}>
                Confirm
              </Button>
              <Button size="xs" variant="plain" class="dim" onClick={() => answer(r, false)}>
                Not now
              </Button>
            </div>
          )}
        </For>
      </Section>
    </Show>
  )
}
