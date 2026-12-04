import type { GetConfig200 } from '../generated/models/index.ts'

// Whether this instance offers password sign-in (#118), from GET /api/config.
export const passwordOn = (config: GetConfig200 | null | undefined) => !!config?.password_login
