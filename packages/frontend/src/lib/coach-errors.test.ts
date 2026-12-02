import { requiredTestValue } from '../test-required.ts'
/* jobErrorText is what a lifter reads when a Coach job fails. A queued job the server refuses
 * when it comes to start it — the process cannot drop privileges — ends with errorClass
 * 'unprivileged'. JOB_ERRORS had no line for that class, so it fell back on the internal line
 * ("Something went wrong on the server."), which says nothing, while the same refusal at enqueue
 * already answers with words the operator can act on (api/coach/routes.js USER_ERROR). This pins
 * the line, and that it reads the same as the enqueue refusal.
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vite-plus/test'

import { jobErrorText, JOB_ERRORS } from './coach-errors.ts'

describe('jobErrorText for a job refused at start for safety', () => {
  it('reads as the refusal at enqueue does, not as internal', () => {
    expect(JOB_ERRORS.unprivileged).toBeTruthy()
    expect(jobErrorText('unprivileged')).toBe(JOB_ERRORS.unprivileged)
    expect(jobErrorText('unprivileged')).not.toBe(JOB_ERRORS.internal)
    // The provider detail a real failure would carry is kept off the lifter's screen on the
    // server path, the same as every other class.
    expect(jobErrorText('unprivileged', 'COACH_UID is not set')).toBe(JOB_ERRORS.unprivileged)
  })

  it('says it in the same words the enqueue refusal answers with (api/coach/routes.js)', () => {
    const routes = readFileSync(new URL('../../../api/coach/routes.ts', import.meta.url), 'utf8')
    const atEnqueue = routes.match(/^\s*unprivileged: '([^']+)'/m)?.[1]
    expect(atEnqueue).toBeTruthy()
    expect(JOB_ERRORS.unprivileged.toLowerCase()).toBe(requiredTestValue(atEnqueue).toLowerCase() + '.')
  })
})

describe('jobErrorText for the provider causes the server sorts out (api/coach/core/failure.js)', () => {
  it('has a translated line of its own for each cause, not the generic one', () => {
    for (const cls of ['quota', 'schema', 'outage', 'unreachable'] as const) {
      expect(jobErrorText(cls)).toBe(JOB_ERRORS[cls])
      expect(jobErrorText(cls)).not.toBe(JOB_ERRORS.provider)
    }
  })

  it('falls back on the server’s own words only for a class this build has never heard of', () => {
    expect(jobErrorText('quota', null, 'server words')).toBe(JOB_ERRORS.quota)
    expect(jobErrorText('brand-new', null, 'server words')).toBe('server words')
    expect(jobErrorText('brand-new')).toBe(JOB_ERRORS.internal)
  })
})
