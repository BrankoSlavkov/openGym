/** @jsxImportSource @solidjs/web */
// Solid side of usePresenceHeartbeat (presence-heartbeat.ts): "training now" on the admin
// dashboard, from the screen's mount to its unmount, with the editing flag it mounted with.
import { onSettled, untrack } from 'solid-js'
import { startPresenceHeartbeat } from './presence-heartbeat.ts'

export function createPresenceHeartbeat(editing: () => boolean): void {
  onSettled(() => startPresenceHeartbeat(untrack(editing)))
}
