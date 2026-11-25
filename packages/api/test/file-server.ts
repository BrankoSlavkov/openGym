// The historical HTTP tests manipulate on-disk fixtures while the API is running.
import { useFileFixtures } from '../db/runtime.ts';

useFileFixtures();
await import('../server.ts');
