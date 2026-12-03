// Mounts a workout primitive (create*.solid.ts) in a Solid root the way a component calls it, for
// its happy-dom test; returns what unmounts it.
import { flush } from 'solid-js'
import { render } from '@solidjs/web'

export function mountPrimitive(setup: () => void): () => void {
  const host = document.body.appendChild(document.createElement('div'))
  const dispose = render(() => {
    setup()
    return null
  }, host)
  flush()
  return () => {
    dispose()
    host.remove()
  }
}
