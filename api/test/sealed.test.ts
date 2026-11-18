// What the calendar feed's sealed token rests on (sealed.ts), and the address rule an outbound
// fetch meets (net-guard.ts outboundLookup).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { deriveKey, seal, open } = await import('../sealed.ts');
const { outboundLookup, outboundAddrOk } = await import('../net-guard.ts');

const SECRET = 'b'.repeat(64);

test('a sealed value opens with the same key and place only', () => {
  const key = deriveKey(SECRET);
  const s = seal(key, 'ogt_secret-token', 'calendar:t1');
  assert.match(s, /^v1\./);
  assert.ok(!s.includes('ogt_secret-token'), 'nothing of the plain text on disk');
  assert.equal(open(key, s, 'calendar:t1'), 'ogt_secret-token');
  assert.equal(open(key, s, 'calendar:t2'), null, 'moved to another row');
  assert.equal(open(deriveKey('c'.repeat(64)), s, 'calendar:t1'), null, 'another server secret');
  const parts = s.split('.');
  parts[3] = Buffer.from('tampered').toString('base64url');
  assert.equal(open(key, parts.join('.'), 'calendar:t1'), null, 'tampered');
  assert.notEqual(seal(key, 'x', 'a'), seal(key, 'x', 'a'), 'a fresh nonce every time');
  assert.throws(() => deriveKey(''), /secret/);
});

test('an outbound fetch never reaches a private, loopback or link-local address', async () => {
  assert.equal(outboundAddrOk('93.184.216.34'), true);
  for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.2', '169.254.169.254', '::1', '[fc00::1]']) assert.equal(outboundAddrOk(ip), false, ip);
  const lookup = outboundLookup();
  const err: any = await new Promise(res => lookup('localhost', { all: true }, e => res(e)));
  assert.equal(err?.code, 'EBLOCKED');
});
