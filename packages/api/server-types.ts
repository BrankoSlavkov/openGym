/* Fork: the account and profile documents that server.ts stores (FORK.md, "The api on Bun and Hono").
 * Typing only: what the code beside them already reads and writes. */
import type { AppState } from '../shared/src/domain.ts';
import type { User } from './http-types.ts';
import type { CredRow } from './passkeys-store.ts';
import type { DeviceLink } from './device-link.ts';
import type { TokenRow } from './tokens.ts';
import type { StoredClient } from './oauth.ts';

/** One push subscription of one browser (POST /api/push/subscribe). */
export interface PushSub {
  userId: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  deviceId?: string;
  created?: string;
}

/** An invite code (INVITE_ONLY). */
interface Invite {
  code: string;
  note?: string;
  createdBy?: string;
  created?: string;
  usedBy?: string;
  usedAt?: string;
  revoked?: boolean;
}

/** Account, registration and authentication records for this instance. */
export interface Db {
  users: User[];
  creds: CredRow[];
  subs: PushSub[];
  invites: Invite[];
  deviceLinks: DeviceLink[];
  apiTokens?: TokenRow[];
  oauthClients?: StoredClient[];
  [key: string]: unknown;
}

/** A profile sync document stored as one versioned value. */
export type StoredState = AppState;

/** A WebAuthn challenge handed out by one ceremony (`kind`) and taken back by the same one. */
export interface Challenge {
  kind: 'register' | 'login' | 'add' | 'link';
  challenge: string;
  name?: string;
  uid?: string;
  code?: string;
  sv?: number;
  proof?: string;
  lh?: string;
}

/** A live-workout heartbeat row (POST /api/activity). */
export interface Presence {
  name: string;
  exIdx: number;
  exTotal: number;
  setsDone: number;
  setsTotal: number;
  startedAt: number;
  updatedAt: number;
  hiddenAt?: number;
}

/** An event in the instance activity log. */
export interface AuditRow {
  id: number;
  ts: number;
  ev: string;
  ok: boolean;
  uid?: string;
  name?: string;
  tgt?: string;
  tname?: string;
  msg?: string;
  act?: string;
  ip?: string;
}
