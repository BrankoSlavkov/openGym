/** @jsxImportSource @solidjs/web */
// The end of the exercise config sheet (migration-plan.md, B7): the note, Save, and what else can be
// done with the slot: edit your own exercise, replace it (#110) or remove it from the routine.
import { Show } from 'solid-js'
import Button from '../../Button.solid.tsx'
import { customExSheet } from '../CustomExSheet.solid.tsx'
import { ownEx } from '../shared/store.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

/** A button that closes the sheet first. */
function Then(props: { icon?: string; variant?: string; label: string; close: () => void; run: () => void }) {
  return (
    <>
      <div style={{ height: '8px' }} />
      <Button
        icon={props.icon}
        variant={props.variant}
        onClick={() => {
          props.close()
          props.run()
        }}
      >
        {props.label}
      </Button>
    </>
  )
}

export default function ConfigEnd(props: {
  m: ExConfigModel
  saveLabel: string
  close: () => void
  onReplace?: (() => void) | null
  onDelete?: (() => void) | null
}) {
  const m = props.m
  return (
    <>
      <textarea
        class="input"
        rows={3}
        maxlength={500}
        style={{ 'margin-bottom': '18px' }}
        placeholder={
          'Note (optional): loading cues, "bar only, then +1 plate/side each set", anything worth remembering'
        }
        value={m.c().note || ''}
        onInput={(e) => {
          const note = e.currentTarget.value
          m.setC((x) => ({ ...x, note }))
        }}
      />
      {/* What saving does, when it is neither of the two usual things: the routine editor's Replace
        (#110) seeds this sheet with the slot it replaces, and saving puts the exercise into that slot. */}
      <Button variant="primary" disabled={m.invalid()} onClick={() => m.save()}>
        {props.saveLabel}
      </Button>
      <Show when={ownEx(m.ex) ? m.ex : null}>
        {(own) => (
          <Then
            icon="pencil"
            label="Edit or delete this exercise"
            close={props.close}
            run={() => customExSheet(own())}
          />
        )}
      </Show>
      {/* The routine editor's counterpart to a workout's Swap (#110): another exercise in this slot,
        with the slot's sets, reps, weight, rule and note kept (lib/routines.ts). What was changed on
        this sheet and not saved is left behind, as closing it would. */}
      <Show when={props.onReplace}>
        {(replace) => <Then icon="swap" label="Replace exercise" close={props.close} run={() => replace()()} />}
      </Show>
      <Show when={props.onDelete}>
        {(remove) => <Then variant="danger" label="Remove from routine" close={props.close} run={() => remove()()} />}
      </Show>
    </>
  )
}
