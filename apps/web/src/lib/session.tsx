'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createApiClient, ApiClientError, type ApiClient } from '@dwell-east/api-client';
import type { MeResponse } from '@dwell-east/contracts';
import { AUTH_HINT_KEY, AUTH_STARTED_EVENT, firebaseConfigured, loadFirebaseAuth } from './firebase-client';

/**
 * Client session. Production: Firebase Authentication ID tokens (refreshed by the SDK) sent as Bearer tokens.
 * Local development without Firebase: when NEXT_PUBLIC_DEV_AUTH=true, a development identity is chosen on the sign-in
 * page and sent as `x-dev-user`; the server accepts it only when DEV_AUTH_ENABLED=true (refused in staging/production).
 */
export const DEV_AUTH = process.env.NEXT_PUBLIC_DEV_AUTH === 'true';
const DEV_KEY = 'de_dev_uid';

type Status = 'loading' | 'signed-out' | 'needs-registration' | 'signed-in';
interface SessionValue {
  status: Status;
  me: MeResponse | null;
  api: ApiClient;
  firebaseUser: { uid: string; email: string | null; emailVerified: boolean } | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  setDevUser: (uid: string | null) => void;
  can: (permission: string) => boolean;
}

const Ctx = createContext<SessionValue | null>(null);
/** True once the Firebase token listener is attached (module-level: one provider per page). */
let authListening = false;

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<MeResponse | null>(null);
  const [fbUser, setFbUser] = useState<SessionValue['firebaseUser']>(null);
  const [devUid, setDevUid] = useState<string | null>(null);

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: '',
        getToken: async () => (firebaseConfigured && authListening ? ((await (await loadFirebaseAuth())?.currentUser?.getIdToken()) ?? null) : null),
        getHeaders: () => {
          const uid = DEV_AUTH && typeof window !== 'undefined' ? window.localStorage.getItem(DEV_KEY) : null;
          return uid ? { 'x-dev-user': uid } : ({} as Record<string, string>);
        },
      }),
    [],
  );

  const refresh = useCallback(async () => {
    try {
      setMe(await api.me.get());
      setStatus('signed-in');
    } catch (e) {
      if (e instanceof ApiClientError && e.code === 'NOT_FOUND') {
        setMe(null);
        setStatus('needs-registration');
      } else {
        setMe(null);
        setStatus('signed-out');
      }
    }
  }, [api]);

  useEffect(() => {
    if (DEV_AUTH) {
      const uid = window.localStorage.getItem(DEV_KEY);
      setDevUid(uid);
      if (uid) void refresh();
      else setStatus('signed-out');
      return;
    }
    if (!firebaseConfigured) {
      setStatus('signed-out');
      return;
    }
    let unsub = () => {};
    let cancelled = false;
    const start = () => {
      if (authListening) return;
      authListening = true;
      void Promise.all([loadFirebaseAuth(), import('firebase/auth')]).then(([auth, { onIdTokenChanged }]) => {
        if (!auth || cancelled) return;
        unsub = onIdTokenChanged(auth, (u) => {
          setFbUser(u ? { uid: u.uid, email: u.email, emailVerified: u.emailVerified } : null);
          if (u) {
            window.localStorage.setItem(AUTH_HINT_KEY, '1');
            void refresh();
          } else {
            window.localStorage.removeItem(AUTH_HINT_KEY);
            setMe(null);
            setStatus('signed-out');
          }
        });
      });
    };
    // Anonymous visitors never download the Auth SDK; returning users (hint set) and fresh sign-ins do.
    if (window.localStorage.getItem(AUTH_HINT_KEY)) start();
    else setStatus('signed-out');
    window.addEventListener(AUTH_STARTED_EVENT, start);
    return () => {
      cancelled = true;
      authListening = false;
      window.removeEventListener(AUTH_STARTED_EVENT, start);
      unsub();
    };
  }, [refresh]);

  const value: SessionValue = {
    status,
    me,
    api,
    firebaseUser: DEV_AUTH && devUid ? { uid: devUid, email: `${devUid}@dev.invalid`, emailVerified: true } : fbUser,
    refresh,
    signOut: async () => {
      if (DEV_AUTH) {
        window.localStorage.removeItem(DEV_KEY);
        setDevUid(null);
      } else {
        const auth = authListening ? await loadFirebaseAuth() : null;
        if (auth) await (await import('firebase/auth')).signOut(auth);
        window.localStorage.removeItem(AUTH_HINT_KEY);
      }
      setMe(null);
      setStatus('signed-out');
    },
    setDevUser: (uid) => {
      if (!DEV_AUTH) return;
      if (uid) window.localStorage.setItem(DEV_KEY, uid);
      else window.localStorage.removeItem(DEV_KEY);
      setDevUid(uid);
      setStatus('loading');
      void refresh();
    },
    can: (p) => !!me?.permissions.includes(p),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside SessionProvider');
  return v;
}

export function errorMessage(e: unknown): string {
  if (e instanceof ApiClientError) return e.message;
  return 'Something went wrong. Please try again.';
}
export function fieldErrorsOf(e: unknown): Record<string, string> {
  return e instanceof ApiClientError && e.fields ? e.fields : {};
}
