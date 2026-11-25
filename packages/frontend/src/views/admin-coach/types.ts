import type {
  AdminCoach as AdminCoachStatus,
  AdminCoachProvidersItem,
  AdminCoachRuntime,
} from '../../generated/models/index.ts'

/** A provider as the card reads it: the spec's fields, how it signs in, where its keys are made, whether it can search. */
export type CoachProvider = AdminCoachProvidersItem & { signIn?: string; keyUrl?: string; web?: boolean }
/** GET /api/admin/coach as this card reads it (the fields the spec leaves loose are spelt out here). */
export type CoachAdmin = Omit<AdminCoachStatus, 'providers' | 'models' | 'runtime' | 'caps' | 'lastError'> & {
  providers: CoachProvider[]
  /** The model each provider was explicitly given. */
  models?: Record<string, string>
  runtime: AdminCoachRuntime
  caps: { perProfileDaily?: number; instanceDaily?: number }
  headers?: Record<string, string> | null
  maxOutputTokens?: number
  web?: boolean
  routinesUrl?: string | null
  lastError?: { errorClass?: string | null; detail?: string | null; at?: string } | null
}
export type CapKey = keyof CoachAdmin['caps']
/** The last "Test the Coach" outcome. */
export interface TestResult {
  pending?: boolean
  ok?: boolean
  version?: string | null
  error?: string | null
}
/** A model server found next to the api. */
export interface FoundServer {
  base: string
  kind: string
  models: string[]
}

export interface KeySheetProps {
  close: () => void
  onDone: () => unknown
  label: string | undefined
}
/** POST /api/admin/coach/connect: the credential, tested where the provider allows it. */
export interface ConnectAnswer {
  test?: { ok?: boolean }
}
/** Where a step sits in the wizard: its number, whether it stands open, and the key that remounts it. */
export interface StepSlot {
  n: number
  open: boolean
  stepKey: string
}
/** Writes part of the Coach config, then reloads the card. */
export type Patch = (body: Record<string, unknown>) => Promise<void>
