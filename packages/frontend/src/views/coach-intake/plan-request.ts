// What the intake asks the server (migration-plan.md, C6; was lib/coach-api.ts disclosure and
// requestPlan for this screen): the provider disclosure the consent screen names, and the plan
// request, through src/data/ (getCoachDisclosure, requestCoachPlan, which asks the data-sharing
// question first). The demo build has no backend and answers both locally (lib/coach-demo.ts, loaded
// only there). The started job is noted for the chat (lib/coach-awaited.ts).
import { runWithOwner } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type { CoachIntake } from '../../generated/models/index.ts'
import { useStore } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import { trackJob } from '../../lib/coach-awaited.ts'
import { getCoachDisclosure, requestCoachPlan } from '../../data/index.solid.ts'
import { askAiConsent } from '../../components/CoachConsentSheet.solid.tsx'
import type { DisclosureInfo } from './intake-model.ts'

const demo = () => import('../../lib/coach-demo.ts')

/** Where the Coach's requests go and what they carry, asked fresh (null-ish fields on old servers). */
export async function readDisclosure(): Promise<DisclosureInfo | null> {
  if (DEMO) return (await demo()).demoDisclosure()
  // Outside any owner: the query neither tracks nor needs the router.
  return runWithOwner(null, () => {
    revalidate(getCoachDisclosure.key)
    return getCoachDisclosure()
  })
}

/** Asks the Coach for a plan from the answers; rejects with code 'declined' on "Not now". */
export async function sendPlan(intake: CoachIntake) {
  if (DEMO) return trackJob((await demo()).demoPlan(useStore.getState().S, intake))
  return trackJob(await requestCoachPlan({ intake }, askAiConsent))
}
