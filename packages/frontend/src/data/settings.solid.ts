/** @jsxImportSource @solidjs/web */
import { postCoachForget } from '../generated/fetch.ts'
import { enablePush, disablePush, sendTestPush, syncPushSubscription } from '../lib/push.ts'
import { dataAction, sessionSignal } from './session.solid.ts'

export const forgetCoachData = dataAction(() => postCoachForget({ signal: sessionSignal() }))
export const setPushNotifications = dataAction((enabled: boolean) =>
  (enabled ? enablePush : disablePush)(sessionSignal()),
)
export const testPushNotification = dataAction(() => sendTestPush(sessionSignal()))
export const syncSettingsPush = () => syncPushSubscription(sessionSignal())
