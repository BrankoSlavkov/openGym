/* Fork: the shapes in DATA_DIR/org.json (org-store.ts describes each list). Typing only. */
import type { Scopes } from './scopes.ts';
import type { ConsentKind } from '../consent.ts';

export type GrantKind = 'trainer' | 'lead';
export type GrantStatus = 'pending' | 'active' | 'ended';

export interface Gym { id: string; name: string; contact: string; created: number; disabled: boolean }
export interface StaffRow { gymId: string; userId: string; role: string; since: number; until: number | null; source?: string }
export interface TrainerRow { userId: string; since: number; until: number | null; source?: string }
export interface MembershipRow { gymId: string; userId: string; since: number; until: number | null; source?: string }
export interface Grant {
  id: string;
  memberId: string;
  kind: GrantKind;
  granteeId: string;
  gymId: string | null;
  scopes: Scopes;
  status: GrantStatus;
  pairId?: string;
  consentId?: string;
  /** the studio grant a private one replaced (stayPrivate) */
  from?: string;
  created: number;
  updated: number;
  endedAt?: number;
  endedBy?: string;
  offerUntil?: number;
}
export interface ConsentRec {
  id: string;
  kind: ConsentKind;
  memberId: string;
  subjectId: string;
  v: number;
  hash: string;
  lang: string;
  scopes?: Record<string, unknown>;
  at: number;
  revokedAt: number | null;
}
export interface CodeRow {
  id: string;
  hash: string;
  kind: 'trainer' | 'gym';
  ownerId: string;
  gymId: string | null;
  uses: number;
  maxUses: number;
  expires: number;
  created: number;
  revokedAt: number | null;
}
export interface OrgDoc {
  v: number;
  gyms: Gym[];
  staff: StaffRow[];
  trainers: TrainerRow[];
  memberships: MembershipRow[];
  grants: Grant[];
  consents: ConsentRec[];
  codes: CodeRow[];
}
/** What a group claim grants (role-claims.ts rolesFromGroups), as syncClaimRoles reads it. */
export interface ClaimRolesIn { staff?: { gymId: string; role: string }[]; freeTrainer?: boolean; memberOf?: string[] }
