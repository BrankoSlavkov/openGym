import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AdminCoach } from '../openapi/schemas.ts';

test('admin coach lastSuccess describes the job record returned by the API', () => {
  const record = { at: '2026-11-20T12:00:00.000Z', uid: 'owner', kind: 'review',
    trigger: 'manual', outcome: 'ready', errorClass: null, ms: 42, detail: null, message: null };
  // Other status fields are optional; validate the field independently of provider setup.
  const schema = AdminCoach.shape.lastSuccess;
  assert.equal(schema.safeParse(record).success, true);
  assert.equal(schema.safeParse(null).success, true);
  assert.equal(schema.safeParse(undefined).success, true);
  assert.equal(schema.safeParse(record.at).success, false);
});

test('admin coach allows the runtime to choose its model', () => {
  assert.equal(AdminCoach.shape.model.safeParse(null).success, true);
  assert.equal(AdminCoach.shape.model.safeParse('configured-model').success, true);
});
