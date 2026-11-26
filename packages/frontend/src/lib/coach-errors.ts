// The Coach's refusals in the app's voice (moved out of coach-api.ts so the Solid screens can use
// them without the React hooks there; coach-api.ts re-exports both).

/** "Not now" on the data-sharing question: nothing was sent, and the screens say nothing. */
export const isDeclined = (e: unknown) => !!e && typeof e === 'object' && 'code' in e && e.code === 'declined'

// Server failure classes, in the app's voice. The provider's own words go to the admin card;
// what a lifter needs is what it means for them and whether trying again will help.
// The lookup is (JOB_ERRORS as Record<string, string>)[cls || ''].
export const JOB_ERRORS = {
  get off() {
    return 'The Coach isn’t set up on this instance.'
  },
  get busy() {
    return 'The Coach is already thinking about your training.'
  },
  get cap() {
    return 'The Coach is taking a rest day. Try again tomorrow.'
  },
  get consent() {
    return 'The Coach needs your go-ahead first.'
  },
  get timeout() {
    return 'The Coach took too long and gave up.'
  },
  get auth() {
    return 'The Coach couldn’t sign in to its provider. The instance owner needs to check its setup.'
  },
  get missing() {
    return 'The Coach isn’t installed properly on this instance.'
  },
  get provider() {
    return 'The Coach couldn’t run. The instance owner needs to check its setup.'
  },
  // The causes api/coach/core/failure.js sorts a provider failure into, each with its own fix.
  get quota() {
    return 'The Coach hit its AI provider’s limit. Try again later, or the instance owner needs to check the plan or key.'
  },
  get schema() {
    return 'The Coach’s AI provider rejected the request format. The instance owner needs to try another model.'
  },
  get outage() {
    return 'The Coach’s AI provider is having an outage. Try again in a little while.'
  },
  get unreachable() {
    return 'The Coach couldn’t reach its AI provider. The instance owner needs to check the endpoint and the network.'
  },
  get cutoff() {
    return 'The connection to the AI provider dropped while the Coach was thinking. Try again, ideally on Wi-Fi.'
  },
  get unusable() {
    return 'The Coach answered with something the app couldn’t use.'
  },
  get restart() {
    return 'The server restarted while the Coach was thinking.'
  },
  get nostate() {
    return 'The Coach couldn’t read your training data.'
  },
  get noworkout() {
    return 'There’s no workout to look at yet. Log one first.'
  },
  // The refusal at enqueue when the process cannot drop privileges (api/coach/jobs.js). The same
  // words as api/coach/routes.js USER_ERROR.unprivileged; what to fix goes to the admin card.
  get unprivileged() {
    return 'The Coach is switched off on this instance for safety reasons.'
  },
  get internal() {
    return 'Something went wrong on the server.'
  },
}
