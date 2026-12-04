/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot, type SolidView } from '../test-mount.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { sheetNode } from './sheets/top-sheet.test-util.ts'
import VoiceSettings from './VoiceSettings.solid.tsx'
import { momentSummary } from './voice-settings/moment-summary.ts'
import { micErrorText, recordType } from './voice-settings/recording-copy.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot, spoken: SpeechSynthesisUtterance[]
beforeEach(() => {
  spoken = []
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string
      constructor(text = '') {
        this.text = text
      }
    },
  )
  vi.stubGlobal('speechSynthesis', {
    speak: (u: SpeechSynthesisUtterance) => spoken.push(u),
    cancel: () => {},
    getVoices: () => [
      { voiceURI: 'anna', name: 'Anna', lang: 'en-GB', localService: true },
      { voiceURI: 'hans', name: 'Hans', lang: 'de-DE' },
    ],
  })
  useStore.setState({ S: { ...useStore.getInitialState().S, unit: 'kg', spokenCues: true }, user: null })
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  try {
    localStorage.clear()
  } catch {
    /* */
  }
})

const render = async (el: SolidView) => {
  await interactAsync(async () => {
    root.render(el)
  })
  await interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
}
const titles = () => [...host.querySelectorAll<HTMLElement>('.lrow .lrow-t')].map((e) => e.textContent)
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )

describe('Settings → Timer alerts → Voice', () => {
  it('shows the voice, speed, pitch, the styles and the moments', async () => {
    await render(() => <VoiceSettings />)
    expect(titles()).toEqual([
      'Voice',
      'Speed',
      'Pitch',
      'Try it',
      'Just the facts',
      'Calm coach',
      'Drill sergeant',
      'Hype man',
      'Deadpan',
      'Your own lines',
      'When a rest starts',
      '10 seconds left',
      'When the rest is over',
      'Before the last set',
      'New record',
    ])
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Voice')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Default voice')
    expect(requiredTestValue(rowTitled('Just the facts')).querySelector<HTMLElement>('.lrow-k')).not.toBeNull()
    expect(host.querySelectorAll<HTMLElement>('[role="slider"]')).toHaveLength(2)
    expect($(host, '[role="slider"]').getAttribute('aria-valuetext')).toBe('1×')
  })
  it('picking a style says one of its lines and keeps it', async () => {
    await render(() => <VoiceSettings />)
    await interactAsync(async () => {
      requiredTestValue(rowTitled('Hype man')).click()
    })
    expect(requiredTestValue(rowTitled('Hype man')).querySelector('.lrow-k')).not.toBeNull()
    expect(useStore.getState().S.cueStyle).toBe('hype')
    expect(requiredTestValue(spoken.at(-1)).text).toBe('LET’S GO! ONE MORE, CHAMP!')
  })
  it('the voice sheet lists this language’s voices; a pick is kept on this device', async () => {
    await render(() => <VoiceSettings />)
    await interactAsync(async () => {
      requiredTestValue(rowTitled('Voice')).click()
    })
    interact(() => root.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    expect(titles()).toEqual(['Default voice', 'Anna'])
    await interactAsync(async () => {
      requiredTestValue(rowTitled('Anna')).click()
    })
    expect(localStorage.getItem('og_speech_voice')).toBe('anna')
    expect(requiredTestValue(requiredTestValue(spoken.at(-1)).voice).name).toBe('Anna')
  })
  it('a moment says what it holds', () => {
    const m: import('../lib/domain-types.ts').MediaRef = {
      at: 1,
      kind: 'audio',
      hash: 'a'.repeat(64),
      mime: 'audio/wav',
      size: 10,
      width: 1,
      height: 1,
      dur: 1,
    }
    expect(momentSummary({}, 'restOver')).toBe('Rest is over')
    expect(momentSummary({}, 'record')).toBe('Quiet')
    expect(momentSummary({ sounds: [{ id: 'v', name: 'x', m, voice: 'record' }] }, 'record')).toBe('Your clip')
  })
  it('editing a pack’s lines makes them your own', async () => {
    useStore.getState().update((s) => {
      s.cueStyle = 'drill'
    })
    await render(() => <VoiceSettings />)
    await interactAsync(async () => {
      requiredTestValue(rowTitled('New record')).click()
    })
    interact(() => root.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    expect(titles()).toContain('New record. I am almost impressed.')
    await interactAsync(async () => {
      requiredTestValue(rowTitled('Edit these lines')).click()
    })
    expect(host.querySelector<HTMLInputElement>('[aria-label="Line 1"]')?.value).toBe(
      'New record. I am almost impressed.',
    )
    expect(useStore.getState().S.cueStyle).toBe('own')
    expect(requiredTestValue(useStore.getState().S.cueLines).record).toEqual([
      'New record. I am almost impressed.',
      'Personal best! Don’t let it go to your head.',
    ])
    expect(requiredTestValue(useStore.getState().S.cueLines).restOver).toEqual([
      'Break’s over. Move it!',
      'Back on the bar. That was not a request.',
    ])
  })
  it('your own lines keep what is being typed, an empty line too, while the profile changes', async () => {
    useStore.getState().update((s) => {
      s.cueStyle = 'own'
      s.cueLines = { record: ['First'] }
    })
    await render(() => <VoiceSettings />)
    await interactAsync(async () => {
      requiredTestValue(rowTitled('New record')).click()
    })
    interact(() => root.render(sheetNode(requiredTestValue(useUI.getState().sheets.at(-1)))))
    const line = (n: number) => host.querySelector<HTMLInputElement>(`[aria-label="Line ${n}"]`)
    await interactAsync(async () => {
      requiredTestValue(rowTitled('Add a line')).click()
    })
    expect(line(2)?.value).toBe('')
    // A change elsewhere in the profile must not take the empty line away.
    interact(() =>
      useStore.getState().update((s) => {
        s.restSec = 95
      }),
    )
    expect(line(2)?.value).toBe('')
    // A trailing space is kept in the field while typing (the saved line is trimmed).
    const input = requiredTestValue(line(1))
    interact(() => {
      input.value = 'First '
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(line(1)?.value).toBe('First ')
    expect(line(2)?.value).toBe('')
    expect(requiredTestValue(useStore.getState().S.cueLines).record).toEqual(['First'])
  })
  it('the microphone and the recorder', () => {
    expect(micErrorText({ name: 'NotAllowedError' })).toMatch(/microphone is off/)
    expect(micErrorText(new Error('x'))).toMatch(/No microphone/)
    expect(recordType({ isTypeSupported: (x) => x === 'audio/webm' })).toBe('audio/webm')
    expect(recordType(undefined)).toBe('')
  })
})
