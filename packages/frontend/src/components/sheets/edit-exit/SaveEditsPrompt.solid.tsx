/** @jsxImportSource @solidjs/web */
// "Save workout changes?" when the editor of a saved workout closes (migration-plan.md, B5; the
// decision is edit-exit/workout-edit-exit.ts).
import { openSolidSheet } from '../../../shell/solid-sheet.ts'
import Button from '../../Button.solid.tsx'

interface PromptProps {
  onSave: () => void
  onLeave: () => void
}

function SaveEditsPrompt(props: PromptProps & { close: () => void }) {
  return (
    <>
      <h3>Save workout changes?</h3>
      <p class="muted">Save your edits to this workout, or keep the original record.</p>
      <Button
        variant="primary"
        onClick={() => {
          props.close()
          props.onSave()
        }}
      >
        Save changes
      </Button>
      <div style={{ height: '8px' }} />
      <Button
        onClick={() => {
          props.close()
          props.onLeave()
        }}
      >
        Don't save
      </Button>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Keep editing
      </Button>
    </>
  )
}

export const saveEditsPromptSheet = (opts: PromptProps) =>
  openSolidSheet((close) => <SaveEditsPrompt onSave={opts.onSave} onLeave={opts.onLeave} close={close} />, {
    kind: 'center',
  })
