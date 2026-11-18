/* Secrets at rest: the calendar feed's token, sealed in db.json so Settings can show the feed
 * address again. AES-256-GCM with a key derived from the server's own secret (DATA_DIR/secret, the
 * one that signs the session cookies), so there is no second key file to lose or to forget in a
 * backup. Each value gets a fresh 96-bit nonce, and where it is stored is bound in as associated
 * data: a sealed value copied into another row does not open.
 *
 * Changing ./data/secret signs everyone out and also makes these unreadable; the calendar feed is
 * then made again in Settings. The HKDF labels below are what existing sealed values were made
 * with, so they stay as they are. */
import crypto from 'node:crypto';

const VERSION = 'v1';

/** The 32-byte key, derived (HKDF-SHA256) so it is never the session key itself. */
export function deriveKey(secret: unknown) {
  if (!secret || String(secret).length < 16) throw new Error('sealed: server secret missing');
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.from(String(secret)), Buffer.from('opengym-integrations'), Buffer.from('connections v1'), 32));
}

/** "v1.<nonce>.<tag>.<ciphertext>", all base64url. `aad` ties it to where it is stored. */
export function seal(key: crypto.CipherKey, plain: unknown, aad: unknown = '') {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(String(aad)));
  const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return [VERSION, iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}

/** The plain text, or null when it cannot be opened (another key, another place, tampered). */
export function open(key: crypto.CipherKey, sealed: unknown, aad: unknown = '') {
  if (typeof sealed !== 'string') return null;
  const [v, iv, tag, ct] = sealed.split('.');
  if (v !== VERSION || !iv || !tag || ct === undefined) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
    d.setAAD(Buffer.from(String(aad)));
    d.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8');
  } catch { return null; }
}
