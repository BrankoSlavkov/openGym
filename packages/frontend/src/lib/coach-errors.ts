// The Coach's refusals and failures in the app's voice.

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

// The same failures on a phone that brought its own key: there is no instance owner to
// check anything, the person reading this is the operator, and the provider's own words
// are the only thing that lets them fix it (a spent quota, a wrong model, a rejected key).
export const BYOK_ERRORS = {
  get auth() {
    return 'Your AI provider rejected the key on this phone. Check it under Settings → AI Coach.'
  },
  get missing() {
    return 'The Coach isn’t set up on this phone. Check Settings → AI Coach.'
  },
  get provider() {
    return 'Your AI provider couldn’t answer.'
  },
  get cutoff() {
    return 'The connection to your AI provider dropped while the Coach was thinking. Try again, ideally on Wi-Fi.'
  },
  get unusable() {
    return 'The Coach answered with something the app couldn’t use.'
  },
  get internal() {
    return 'Something went wrong on this phone.'
  },
}

// The classes that mean the provider call itself failed, as opposed to the app or the server.
// A phone with its own key has one line for all of them ("Your AI provider couldn't answer.")
// and the provider's own words attached under it, which is the part its operator can act on.
const PROVIDER_CLASSES = new Set([
  'auth',
  'quota',
  'schema',
  'outage',
  'cutoff',
  'unreachable',
  'timeout',
  'missing',
  'provider',
])

/** The line the person sees for a failed job — with the reason attached where they can act on it.
 *
 *  `serverText` is the API's own short line for a failure class this build has no translated line
 *  for. The server sorts a provider failure by cause now (quota, schema, outage, unreachable), and
 *  a class the app has never heard of used to fall back on "Something went wrong on the server.",
 *  which is both untrue and useless. The app's own line still wins wherever there is one, so a
 *  translated build keeps translating; the server's English is only the last resort.
 */
export function jobErrorText(cls?: string, detail?: unknown, serverText?: string | null) {
  const own = false
  // On a phone with its own key the instance-owner lines for the provider causes would point at
  // somebody who isn't there: the provider line plus the provider's own words says it better.
  const base = own
    ? (BYOK_ERRORS as Record<string, string>)[cls || ''] ||
      (PROVIDER_CLASSES.has(cls || '') && !['timeout', 'missing'].includes(cls || '')
        ? BYOK_ERRORS.provider
        : (JOB_ERRORS as Record<string, string>)[cls || '']) ||
      BYOK_ERRORS.internal
    : (JOB_ERRORS as Record<string, string>)[cls || ''] || serverText || JOB_ERRORS.internal
  const why =
    own && detail
      ? String(detail as string)
          .trim()
          .slice(0, 300)
      : ''
  return why ? `${base}\n${why}` : base
}
