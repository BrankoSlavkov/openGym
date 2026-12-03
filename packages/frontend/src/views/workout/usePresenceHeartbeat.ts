import { useEffect } from 'react'
import { startPresenceHeartbeat } from './presence-heartbeat.ts'

// The heartbeat is in presence-heartbeat.ts (shared with createPresenceHeartbeat.solid.ts). Once,
// with the editing flag the screen opened with.
export function usePresenceHeartbeat(editing: boolean) {
  useEffect(() => startPresenceHeartbeat(editing), [])
}
