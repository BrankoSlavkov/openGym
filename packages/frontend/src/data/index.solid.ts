/** @jsxImportSource @solidjs/web */
/**
 * Server data for Solid screens. Read a query with an async Solid 2 memo under the
 * route's Loading and Errored boundaries. Pass concrete filters as query arguments,
 * including todayISO() for trainer data keyed by local date.
 *
 *   const tokens = createMemo(() => listTokens())
 *   const refreshing = () => isPending(tokens)
 *   // Read tokens().tokens in JSX. In an event handler, await revokeToken(id).
 *
 * Writes send the request and then revalidate the affected reads (dataAction). They are
 * not core actions: one would hold back what its caller wrote just before ("busy").
 * For immediate feedback, derive an optimistic signal from a read and set it
 * inside a generator action from solid-js, as createCalendarCompletionPreference does.
 * Solid restores the read's value when the action settles.
 * Coach job actions ask for fresh provider disclosure and take the screen's consent
 * prompt. Demo Coach behavior and status polling belong to the screen.
 */
export { sameSession } from './session.solid.ts'
export * from './account.solid.ts'
export * from './coach.solid.ts'
export * from './community.solid.ts'
export * from './connections.solid.ts'
export * from './connector.solid.ts'
export * from './sharing.solid.ts'
export * from './trainer.solid.ts'
