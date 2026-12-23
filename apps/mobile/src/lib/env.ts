/** Public configuration (EXPO_PUBLIC_* is inlined at build time; never put secrets here). */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3000').replace(/\/$/, '');
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? API_BASE_URL).replace(/\/$/, '');
/** Local development only: send x-dev-user (server refuses it outside development/test). */
export const DEV_AUTH = process.env.EXPO_PUBLIC_DEV_AUTH === 'true';
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
export const firebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);
