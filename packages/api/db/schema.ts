import { integer, json, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';
import type { StoredState } from '../server-types.ts';

export const documents = pgTable('opengym_documents', {
  kind: text().notNull(),
  id: text().notNull(),
  data: json().notNull().$type<object>(),
}, t => [primaryKey({ columns: [t.kind, t.id] })]);

// The sync document is loaded as a unit. Keep the revision and size separately so polling and
// reminder scans can work without fetching a full training history.
export const profiles = pgTable('opengym_profiles', {
  id: text().primaryKey(),
  data: json().notNull().$type<StoredState>(),
  bytes: integer().notNull(),
  revision: json().notNull().$type<number>(),
  writeId: text('write_id'),
});

export const imports = pgTable('opengym_imports', {
  name: text().primaryKey(),
});
