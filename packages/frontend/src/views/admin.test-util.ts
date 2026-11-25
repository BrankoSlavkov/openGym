import type { AdminUsers200 } from '../generated/models/index.ts'

/** Admin screens also exercise omitted fields and responses from older servers. */
export interface AdminAnswerFixtures {
  [path: string]: unknown
  '/api/admin/users'?: Omit<AdminUsers200, 'trainers'> & { trainers?: boolean }
}
