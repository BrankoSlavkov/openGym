/** @jsxImportSource @solidjs/web */
// The page a signed-out visitor sees: the sign-in screen (views/Login.solid.tsx), loaded lazily so it
// and its icons (Lucide) are not in the first load (migration-plan.md, A5). Contained like a route's
// screen (Page.solid.tsx RoutePage): an error shows ScreenFailed, not a blank app.
import { Errored, lazy, Loading } from 'solid-js'

const Login = lazy(() => import('../views/Login.solid.tsx'))
const ScreenFailed = lazy(() => import('./ScreenFailed.solid.tsx').then((m) => ({ default: m.ScreenFailed })))

export function SignedOut() {
  return (
    <Errored
      fallback={(err) => (
        <Loading fallback={null}>
          <ScreenFailed error={err()} />
        </Loading>
      )}
    >
      <Loading fallback={null}>
        <Login />
      </Loading>
    </Errored>
  )
}
