'use client';

import { AUTH_STARTED_EVENT, loadFirebaseAuth } from './firebase-client';

/** Maps Firebase Auth error codes to plain-language messages (never leaks whether an email exists on sign-in). */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Try signing in.';
    case 'auth/weak-password':
      return 'Use at least 8 characters, mixing letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network problem. Check your connection.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in was cancelled.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

async function auth() {
  const a = await loadFirebaseAuth();
  if (!a) throw Object.assign(new Error('Firebase not configured'), { code: 'auth/not-configured' });
  // Make sure the session provider is listening for the token this flow is about to produce.
  window.dispatchEvent(new Event(AUTH_STARTED_EVENT));
  return { a, m: await import('firebase/auth') };
}

export async function signInWithEmail(email: string, password: string) {
  const { a, m } = await auth();
  return m.signInWithEmailAndPassword(a, email, password);
}
export async function signInWithGoogle() {
  const { a, m } = await auth();
  return m.signInWithPopup(a, new m.GoogleAuthProvider());
}
export async function signUpWithEmail(email: string, password: string) {
  const { a, m } = await auth();
  const cred = await m.createUserWithEmailAndPassword(a, email, password);
  await m.sendEmailVerification(cred.user, { url: `${window.location.origin}/sign-up?complete=1` });
  return cred;
}
export async function sendReset(email: string) {
  const { a, m } = await auth();
  await m.sendPasswordResetEmail(a, email, { url: `${window.location.origin}/sign-in` });
}
export async function resendVerification() {
  const { a, m } = await auth();
  if (a.currentUser) await m.sendEmailVerification(a.currentUser);
}
export async function reloadUser() {
  const { a } = await auth();
  await a.currentUser?.reload();
  await a.currentUser?.getIdToken(true);
  return a.currentUser?.emailVerified ?? false;
}
export async function changePassword(current: string, next: string) {
  const { a, m } = await auth();
  const u = a.currentUser;
  if (!u?.email) throw new Error('Not signed in');
  await m.reauthenticateWithCredential(u, m.EmailAuthProvider.credential(u.email, current));
  await m.updatePassword(u, next);
}
