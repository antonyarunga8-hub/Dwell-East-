import 'server-only';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { DomainError } from '@dwell-east/domain';
import { serverEnv } from './env';

export function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const env = serverEnv();
  if (!env.FIREBASE_PROJECT_ID) throw new DomainError('INTEGRATION_UNAVAILABLE', 'FIREBASE_PROJECT_ID is not configured');
  if (env.FIRESTORE_EMULATOR_HOST || env.FIREBASE_AUTH_EMULATOR_HOST) return initializeApp({ projectId: env.FIREBASE_PROJECT_ID });
  if (!env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) throw new DomainError('INTEGRATION_UNAVAILABLE', 'Firebase Admin credentials are not configured');
  return initializeApp({
    credential: cert({ projectId: env.FIREBASE_PROJECT_ID, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }),
    projectId: env.FIREBASE_PROJECT_ID,
  });
}
