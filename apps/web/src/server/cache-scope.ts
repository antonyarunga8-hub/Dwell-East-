import { randomUUID } from 'node:crypto';

const PROCESS: string = randomUUID();

/**
 * Next.js keeps cached data in `.next/cache` between builds. Without this, a production build made in a folder where the
 * browser tests had run would show their test listings. The in-memory store dies with its process, so its cache does too.
 */
export const cacheScope = (env: Record<string, string | undefined> = process.env, processId = PROCESS) =>
  env.DATA_STORE === 'firestore' ? ['firestore', env.APP_ENV ?? 'development', env.FIREBASE_PROJECT_ID ?? '', env.FIRESTORE_EMULATOR_HOST ?? ''].join(':') : `memory:${processId}`;
