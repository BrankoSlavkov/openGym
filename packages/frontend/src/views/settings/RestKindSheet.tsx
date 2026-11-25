import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { unlock, chime } from '../../lib/sound.ts'
import { REST_SOUND_IDS } from '../../lib/rest-sounds.ts'
import {
  slotChoice,
  kindChoice,
  setKindSound,
  soundsOf,
  type RestKind,
  type SoundSource,
} from '../../lib/user-sounds.ts'
import { Section, Row, Button } from '../../components/ui.tsx'
import { REST_SOUND_LABEL, REST_KIND_COPY, soundName } from './rest-sound-copy.ts'

const playChoice = (S: SoundSource, id: string) => {
  unlock(true)
  const own = typeof id === 'string' && id.startsWith('u:') ? soundsOf(S).find((e) => 'u:' + e.id === id) : null
  chime(true, own ? 'u:' + own.m.hash : id)
}
export function RestKindSheet({ kind, close }: { kind: RestKind; close: () => void }) {
  const S = useStore((s) => s.S)
  const own = kindChoice(S, kind)
  const rest = slotChoice(S, 'rest')
  const set = (v: string | null) => {
    useStore.getState().update((s) => {
      setKindSound(s, kind, v)
    })
    playChoice(useStore.getState().S, v == null ? rest : v)
  }
  return (
    <>
      <h3>{REST_KIND_COPY[kind][0]}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Tap one to hear it.
      </div>
      <Section>
        <Row
          icon={own ? 'play' : 'speaker'}
          iconTint="var(--pink)"
          title={`Same as the rest (${soundName(S, rest)})`}
          accessory={own ? 'none' : 'check'}
          onClick={() => set(null)}
        />
        {REST_SOUND_IDS.map((id) => (
          <Row
            key={id}
            icon={own === id ? 'speaker' : 'play'}
            iconTint="var(--pink)"
            title={REST_SOUND_LABEL[id]}
            accessory={own === id ? 'check' : 'none'}
            onClick={() => set(id)}
          />
        ))}
      </Section>
      {soundsOf(S).length > 0 && (
        <Section title="Your own sounds">
          {soundsOf(S).map((e) => (
            <Row
              key={e.id}
              icon={own === 'u:' + e.id ? 'speaker' : 'play'}
              iconTint="var(--pink)"
              title={e.name}
              accessory={own === 'u:' + e.id ? 'check' : 'none'}
              onClick={() => set('u:' + e.id)}
            />
          ))}
        </Section>
      )}
      <div style={{ height: 14 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
export const restKindSheet = (kind: RestKind) =>
  useUI.getState().openSheet((close) => <RestKindSheet kind={kind} close={close} />)
