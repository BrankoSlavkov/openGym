/** @jsxImportSource @solidjs/web */
import { sx } from '../../solid/sx.ts'
import { styles } from '../TrainerSheets.styles.ts'
import { useUI } from '../../store/useUI.ts'
import { fmtDate } from '../../lib/format.ts'
import { Button } from '../ui.solid.ts'

async function copyText(s: string, toast: (msg: string) => void) {
  try {
    await navigator.clipboard.writeText(s)
    toast('Copied')
  } catch {
    toast(s)
  }
}

/** A code, shown once and big, with copy and share. */
export function CodeCard(props: { code: string; link: string; expires: number; uses: number }) {
  const toast = useUI.getState().toast
  const share = () =>
    typeof navigator.share === 'function'
      ? navigator.share({ text: props.link }).catch(() => {})
      : copyText(props.link, toast)
  return (
    <div class={sx('tr-code', styles.trCode).class}>
      <div class={sx('tr-code-v', styles.trCodeV).class} aria-live="polite">
        {props.code}
      </div>
      <div class="tr-tile-s">
        {`Valid until ${fmtDate(new Date(props.expires).toISOString().slice(0, 10))}`}
        {props.uses ? ' · ' + `${props.uses} uses` : ''}
      </div>
      <div class="tr-code-a">
        <Button size="sm" variant="tinted" icon="copy" onClick={() => copyText(props.code, toast)}>
          Copy code
        </Button>
        <Button size="sm" variant="tinted" icon="share" onClick={share}>
          Share link
        </Button>
      </div>
    </div>
  )
}
