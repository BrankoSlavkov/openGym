/* Talking to the identity provider: discovery (.well-known/openid-configuration), its key set,
 * the token endpoint and userinfo. Each answer is size-capped and time-boxed, the discovery
 * document and the keys are cached for an hour, and the last error is kept for the admin page. */
import { OidcError } from './jwt.ts';
import { errMessage, isRecord } from '../narrow.ts';
import type { OidcConfig } from './config.ts';

/** The discovery document, checked: the three endpoints are https (or http for an http issuer). */
export type ProviderMeta = Record<string, unknown> & {
  issuer: string; authorization_endpoint: string; token_endpoint: string; jwks_uri: string;
  userinfo_endpoint?: string; end_session_endpoint?: string; id_token_signing_alg_values_supported?: unknown;
};
export type TokenAnswer = Record<string, unknown> & { id_token: string; access_token?: unknown };
type KeySet = Record<string, unknown> & { keys: unknown[] };

const HOUR = 3600000;
const MAX_BYTES = 256 * 1024;
const TIMEOUT_MS = 10000;
// Keys rotate: a token with an unknown kid fetches the set again, but not more often than this,
// so junk tokens cannot turn us into a request amplifier against the provider.
const REFETCH_MIN_MS = 30000;

async function readJson(r: Response, what: string): Promise<unknown> {
  const text = await r.text();
  if (text.length > MAX_BYTES) throw new OidcError('provider', `the ${what} answer is too large`);
  try { return JSON.parse(text); } catch { throw new OidcError('provider', `the ${what} answer is not JSON`); }
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
export function createProvider(cfg: Pick<OidcConfig, 'issuer' | 'redirectUri' | 'clientId' | 'clientSecret' | 'tokenAuth'>, { fetchImpl = globalThis.fetch, now = Date.now }: { fetchImpl?: Fetch; now?: () => number } = {}) {
  let meta: ProviderMeta | null = null, metaAt = 0;
  let keys: KeySet | null = null, keysAt = 0, keysTriedAt = 0;
  const status: { lastOk: number | null; lastError: string | null; lastErrorAt: number | null } = { lastOk: null, lastError: null, lastErrorAt: null };
  const fail = (e: unknown) => { status.lastError = errMessage(e) || String(e); status.lastErrorAt = now(); };

  async function call(url: string, init: RequestInit, what: string): Promise<Record<string, unknown>> {
    let r;
    try { r = await fetchImpl(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) }); }
    catch (e) { throw new OidcError('provider', `the ${what} could not be reached (${e instanceof Error && e.name === 'TimeoutError' ? 'timeout' : 'network'})`); }
    const raw = await readJson(r, what);
    // Fork: every answer used here is a JSON object; anything else reads as an empty one.
    const body = isRecord(raw) ? raw : {};
    if (!r.ok) {
      const why = typeof body.error === 'string' ? body.error.slice(0, 60) : 'HTTP ' + r.status;
      throw new OidcError('provider', `the ${what} said no (${why})`);
    }
    return body;
  }

  // An https issuer must not hand us plain-http endpoints.
  const sameSecurity = (u: string) => {
    try { const x = new URL(u); return /^https?:$/.test(x.protocol) && (!cfg.issuer.startsWith('https:') || x.protocol === 'https:'); }
    catch { return false; }
  };

  async function discover({ force = false }: { force?: boolean } = {}): Promise<ProviderMeta> {
    if (meta && !force && now() - metaAt < HOUR) return meta;
    try {
      const doc = await call(cfg.issuer + '/.well-known/openid-configuration', { headers: { Accept: 'application/json' } }, 'discovery document');
      // The document must be for the issuer we were told to trust (OIDC Discovery 4.3).
      if (typeof doc.issuer !== 'string' || doc.issuer.replace(/\/+$/, '') !== cfg.issuer) throw new OidcError('provider', 'the discovery document names another issuer');
      for (const k of ['authorization_endpoint', 'token_endpoint', 'jwks_uri']) {
        const v = doc[k];
        if (typeof v !== 'string' || !sameSecurity(v)) throw new OidcError('provider', `the discovery document has no usable ${k}`);
      }
      for (const k of ['userinfo_endpoint', 'end_session_endpoint']) { const v = doc[k]; if (v !== undefined && (typeof v !== 'string' || !sameSecurity(v))) delete doc[k]; }
      if (Array.isArray(doc.code_challenge_methods_supported) && !doc.code_challenge_methods_supported.includes('S256')) {
        throw new OidcError('provider', 'the provider does not offer PKCE with S256');
      }
      // Checked just above: issuer and the three endpoints are strings.
      const checked = doc as ProviderMeta;
      meta = checked; metaAt = now(); status.lastOk = now();
      return checked;
    } catch (e) {
      fail(e);
      // A provider that blips keeps working on what it told us last.
      if (meta && !force) return meta;
      throw e;
    }
  }

  async function jwks({ force = false }: { force?: boolean } = {}): Promise<KeySet> {
    if (keys && !force && now() - keysAt < HOUR) return keys;
    if (keys && force && now() - keysTriedAt < REFETCH_MIN_MS) return keys;
    keysTriedAt = now();
    const m = await discover();
    try {
      const set = await call(m.jwks_uri, { headers: { Accept: 'application/json' } }, 'key set');
      const list = set.keys;
      if (!Array.isArray(list)) throw new OidcError('provider', 'the key set has no keys');
      const got: KeySet = { ...set, keys: list };
      keys = got; keysAt = now();
      return got;
    } catch (e) { fail(e); if (keys) return keys; throw e; }
  }

  async function exchange({ code, verifier }: { code: string; verifier: string }): Promise<TokenAnswer> {
    const m = await discover();
    const form = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: cfg.redirectUri, code_verifier: verifier });
    const headers: Record<string, string> = { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' };
    if (cfg.clientSecret && cfg.tokenAuth === 'basic') {
      // RFC 6749 2.3.1: both halves form-encoded before the base64.
      const enc = (s: string) => encodeURIComponent(s).replace(/%20/g, '+');
      headers.Authorization = 'Basic ' + Buffer.from(enc(cfg.clientId) + ':' + enc(cfg.clientSecret)).toString('base64');
    } else {
      form.set('client_id', cfg.clientId);
      if (cfg.clientSecret) form.set('client_secret', cfg.clientSecret);
    }
    try {
      const tok = await call(m.token_endpoint, { method: 'POST', headers, body: form.toString() }, 'token endpoint');
      const idToken = tok.id_token;
      if (typeof idToken !== 'string') throw new OidcError('provider', 'the token endpoint sent no ID token');
      status.lastOk = now();
      return { ...tok, id_token: idToken };
    } catch (e) { fail(e); throw e; }
  }

  async function userinfo(accessToken: unknown) {
    const m = await discover();
    if (!m.userinfo_endpoint || typeof accessToken !== 'string') return null;
    try { return await call(m.userinfo_endpoint, { headers: { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' } }, 'userinfo endpoint'); }
    catch (e) { fail(e); return null; }
  }

  return { discover, jwks, exchange, userinfo, status, get meta() { return meta; }, get keyCount() { return keys?.keys?.length || 0; } };
}
