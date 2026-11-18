/* Fork: one shared item in DATA_DIR/shared/items.json (library/routes.ts writes it). Typing only. */
import type { ConsentRec } from '../trainers/org-types.ts';
import type { Payload } from './clean.ts';

export type ItemStatus = 'live' | 'pending' | 'hidden' | 'withdrawn' | 'removed';
export type Report = { by: string | null; reason: string; note: string; at: number };
export type Moderation = { by: string | null; at: number; action: string; reason: string };
export interface LibraryItem {
  id: string;
  type: string;
  gymId: string | null;
  owner: string;
  /** which of the owner's own things this is (`sound:<id>`) */
  src: string | null;
  title: string;
  desc: string;
  lang: string;
  payload: Payload | null;
  /** every file hash the payload names */
  media: string[];
  version: number;
  rev: number;
  status: ItemStatus | string;
  createdAt: number;
  updatedAt: number;
  consent: Pick<ConsentRec, 'id' | 'v' | 'at'> & Partial<ConsentRec> | null;
  stats: { imports: number };
  importers: string[];
  reports: Report[];
  mod: Moderation | null;
  ownerGone?: boolean;
}
