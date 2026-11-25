export type DocumentKind =
  | 'accounts' | 'organization' | 'library' | 'library-blocklist' | 'sharing'
  | 'live' | 'coach-settings' | 'coach-user' | 'coach-auth' | 'media-gc' | 'audit';

/** Synchronous snapshots for account and permission decisions made within one event-loop turn. */
export interface Documents {
  read(kind: DocumentKind, id?: string): unknown;
  ids(kind: DocumentKind): string[];
  write(kind: DocumentKind, id: string, value: object): void;
  remove(kind: DocumentKind, id: string): boolean;
}
