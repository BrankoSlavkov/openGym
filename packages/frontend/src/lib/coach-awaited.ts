// The Coach job this app last started and has not written a reply for yet (moved out of
// coach-api.ts so the Solid screens can record it without the React hooks there). A run that fails
// before the first status poll (a provider refusing the connection answers in milliseconds) is never
// seen running, so "running, then gone" cannot be the only way the chat learns a run ended: it also
// compares the server's last outcome with the id the start request returned. Kept at module level,
// because the plan the intake asks for is started on another screen.
let awaited: string | null = null

/** Notes the job a start request returned, and hands the answer on unchanged. */
export const trackJob = <T extends { job?: { id?: string } | null }>(r: T): T => {
  if (r?.job?.id) awaited = r.job.id
  return r
}
export const awaitedJob = () => awaited
export const settleAwaited = (id?: string | null) => {
  if (!id || awaited === id) awaited = null
}
