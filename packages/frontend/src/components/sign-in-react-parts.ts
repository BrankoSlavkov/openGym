// The React modules the Solid sign-in screen still calls (views/Login.solid.tsx, LostAccess.solid.tsx;
// migration-plan.md, A5); the sign-in counterpart of shell/react-parts.ts, kept apart so the screen does
// not pull the shell's React screens into its module graph. Empty, and deleted, when Passkeys converts (D).
export { openDeviceLinkRedeem } from './Passkeys.tsx'
