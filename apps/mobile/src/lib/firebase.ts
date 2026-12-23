import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
// React Native build of firebase/auth exposes getReactNativePersistence.
import { getAuth, initializeAuth, getReactNativePersistence, type Auth } from 'firebase/auth';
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
