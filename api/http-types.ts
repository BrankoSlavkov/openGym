/* Fork: the shapes the route modules beside server.ts are handed (FORK.md, "The api on Bun and
 * Hono"). Handlers keep upstream's node req/res signature; these types say what server.ts gives
 * them. Typing only. */
import type { IncomingMessage, ServerResponse } from 'node:http';

/** node's request as a handler sees it: http-app.ts puts the path parameters on it. */
export type Req = IncomingMessage & {
  routePath?: string;
  routeKey?: string;
  mediaHash?: string;
  itemId?: string;
  calToken?: string;
  targetUid?: string;
  docFile?: string;
};
export type Res = ServerResponse;
/** `'METHOD /path': async (req, res) => {}` */
export type Handler = (req: Req, res: Res) => unknown;
export type RouteMap = Record<string, Handler>;

export type Headers = Record<string, string | number | readonly string[]>;
/** server.ts json(): writes `obj` as the JSON answer with `code`. */
export type JsonFn = (res: Res, code: number, obj: unknown, extraHeaders?: Headers) => void;
/** server.ts readBody(): the parsed JSON object (it refuses anything else), never trusted. */
export type ReadBodyFn = (req: Req) => Promise<Record<string, unknown>>;

/** A profile row in db.json (server.ts keeps more fields; these are the ones read beside it). */
export interface User {
  id: string;
  name: string;
  created?: string;
  email?: string;
  disabled?: boolean;
  admin?: boolean;
  owner?: boolean;
  sv?: number;
  oidc?: unknown;
  pw?: unknown;
  invitedBy?: string;
  share?: { banned?: unknown; bannedAt?: number; reason?: string };
  [key: string]: unknown;
}
export type ReadSessionFn = (req: Req) => User | null;
/** Resolves the caller and answers 401/403 itself when they are not an admin. */
export type RequireAdminFn = (req: Req, res: Res) => User | null;
/** server.ts audit(): never throws. */
export type AuditFields = {
  ok?: boolean;
  user?: { id: string; name?: unknown } | null;
  uid?: string;
  name?: string;
  target?: { id: string; name?: unknown } | null;
  msg?: string | null;
  [key: string]: unknown;
};
export type AuditFn = (req: Req, ev: string, f?: AuditFields) => void;
export type Log = {
  log?: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
};
