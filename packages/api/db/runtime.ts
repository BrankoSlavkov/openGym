import { openStorage } from './storage.ts';

// Only the legacy fixture runner installs this before importing the application.
let fileFixtures = false;
export function useFileFixtures() { fileFixtures = true; }

export async function startStorage(dataDir: string) {
  const url = process.env.DATABASE_URL;
  if (fileFixtures) return null;
  if (!url) throw new Error('DATABASE_URL is required. Configure a PostgreSQL database for openGym.');
  try { return await openStorage(dataDir, url); }
  catch (e) {
    // Drizzle errors can contain entire credentials/profile documents as query parameters.
    if (e instanceof Error && e.message.startsWith('Cannot import ')) throw e;
    if (e instanceof Error && e.message.startsWith('Another openGym API')) throw e;
    throw new Error('Could not initialize PostgreSQL storage. Check the connection, database permissions, and server logs.');
  }
}
