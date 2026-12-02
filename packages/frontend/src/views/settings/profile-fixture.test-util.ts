import type { AppState } from '../../lib/domain-types.ts'
import { useStore, type ProfileState } from '../../store/useStore.ts'

export function setSettingsProfile(S: AppState) {
  useStore.setState({
    S: S as ProfileState,
    user: null,
    update: (mut) => {
      const next = structuredClone(useStore.getState().S)
      mut(next)
      useStore.setState({ S: next })
    },
  })
}
