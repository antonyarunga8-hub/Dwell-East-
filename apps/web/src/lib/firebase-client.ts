'use client';

import type { Auth } from 'firebase/auth';

/**
 * Firebase Web SDK, loaded on demand. Public pages do not download the Auth SDK (~47 kB gzipped) unless the visitor
 * has signed in before on this device (see AUTH_HINT_KEY) or opens a sign-in / account flow.
 */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** True only when the public Firebase web config is present. */
export const firebaseConfigured = !!(config.apiKey && config.authDomain && config.projectId);

/** Set while a Firebase user is signed in on this device; holds no identity data. */
export const AUTH_HINT_KEY = 'de_auth_hint';
/** Fired after a sign-in so the session provider attaches its token listener. */
export const AUTH_STARTED_EVENT = 'dwell:auth-started';

let authPromise: Promise<Auth | null> | null = null;

export function loadFirebaseAuth(): Promise<Auth | null> {
  if (!firebaseConfigured || typeof window === 'undefined') return Promise.resolve(null);
  authPromise ??= (async () => {
    const [{ getApps, initializeApp }, { getAuth }] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    return getAuth(getApps()[0] ?? initializeApp(config));
  })();
  return authPromise;
}
