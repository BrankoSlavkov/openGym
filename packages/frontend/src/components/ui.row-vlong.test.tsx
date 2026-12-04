/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// QA2 1.4.5: in German, Settings → Training → "Pause vor der nächsten Übung" with "Wie die
// Arbeitssätze" beside it left the title a column a word wide at 390 px. A worded value on a row
// with a subtitle is marked .lrow-vlong, which index.css moves under the text on a phone.
import appCss from 'virtual:opengym-selector-css'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { Row, VALUE_BESIDE_MAX } from './ui.solid.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})
const cls = (el: SolidView) => {
  void interact(() => root.render(el))
  return $(host, '.lrow').className
}

describe('a long worded value goes under a row’s text on a phone', () => {
  it('marks only rows with an icon, a subtitle and a long worded value', () => {
    expect(
      cls(() => (
        <Row
          icon="timer"
          title="Pause vor der nächsten Übung"
          subtitle="Nach dem letzten Satz"
          value="Wie die Arbeitssätze"
        />
      )),
    ).toContain('lrow-vlong')
    expect(
      cls(() => (
        <Row icon="timer" title="Pause vor der nächsten Übung" subtitle="Nach dem letzten Satz" value="2:00" />
      )),
    ).not.toContain('lrow-vlong')
    expect(cls(() => <Row icon="timer" title="Sprache" value="Bahasa Indonesia" />)).not.toContain('lrow-vlong')
    expect(cls(() => <Row title="x" subtitle="y" value="Wie die Arbeitssätze" />)).not.toContain('lrow-vlong')
    expect('Like the work sets'.length).toBeGreaterThan(VALUE_BESIDE_MAX)
  })
  it('index.css stacks it under the text up to phone width', () => {
    const css = appCss
    const block = css.slice(css.indexOf('@media (max-width:430px){\n  .lrow.lrow-vlong'))
    expect(block).toMatch(/\.lrow\.lrow-vlong>\.lrow-v\{grid-column:2;grid-row:2;max-width:none/)
  })
})
