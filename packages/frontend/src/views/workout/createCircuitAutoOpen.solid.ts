/** @jsxImportSource @solidjs/web */
// Solid side of useCircuitAutoOpen: a one-circuit workout opens on its player (circuit-auto-open.ts),
// checked as the screen mounts and whenever the workout changes.
import { createEffect, createMemo } from 'solid-js'
import { circuitAutoOpen } from './circuit-auto-open.ts'

export function createCircuitAutoOpen(workoutId: () => string): void {
  createEffect(createMemo(workoutId), () => circuitAutoOpen())
}
