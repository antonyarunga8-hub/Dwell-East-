import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';

// Metro resolves firebase/auth → @firebase/auth's "react-native" build, which exports getReactNativePersistence at runtime;
// firebase/auth's shared type declarations omit it, so it is typed explicitly here.
const { getReactNativePersistence } = FirebaseAuth as typeof FirebaseAuth & { getReactNativePersistence: (storage: unknown) => Persistence };
import { firebaseConfig, firebaseConfigured } from './env';

let auth: Auth | null = null;

/** Firebase Auth with tokens persisted in AsyncStorage (the SDK refreshes ID tokens automatically). */
export function firebaseAuth(): Auth | null {
  if (!firebaseConfigured) return null;
  if (auth) return auth;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  try {
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app);
  }
  return auth;
}
