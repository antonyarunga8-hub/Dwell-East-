import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { createApiClient, ApiClientError, type ApiClient } from '@dwell-east/api-client';
import type { MeResponse } from '@dwell-east/contracts';
import { API_BASE_URL, DEV_AUTH } from './env';
import { firebaseAuth } from './firebase';

type Status = 'loading' | 'signed-out' | 'needs-registration' | 'signed-in';
interface SessionValue {
  status: Status;
  me: MeResponse | null;
  api: ApiClient;
  email: string | null;
  emailVerified: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  setDevUser: (uid: string | null) => Promise<void>;
  can: (permission: string) => boolean;
}

const Ctx = createContext<SessionValue | null>(null);
const DEV_KEY = 'de_dev_uid';
let devUidCache: string | null = null;

/** Same API and business rules as the web app: the mobile app never talks to Firestore for writes. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [me, setMe] = useState<MeResponse | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [emailVerified, setVerified] = useState(false);

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: API_BASE_URL,
        getToken: async () => (await firebaseAuth()?.currentUser?.getIdToken()) ?? null,
        getHeaders: (): Record<string, string> => (DEV_AUTH && devUidCache ? { 'x-dev-user': devUidCache } : {}),
      }),
    [],
  );

  const refresh = useCallback(async () => {
    try {
      setMe(await api.me.get());
      setStatus('signed-in');
    } catch (e) {
      setMe(null);
      if (e instanceof ApiClientError && e.code === 'NOT_FOUND') setStatus('needs-registration');
      else if (e instanceof ApiClientError && e.code === 'NETWORK_ERROR') setStatus((s) => (s === 'loading' ? 'signed-out' : s));
      else setStatus('signed-out');
    }
  }, [api]);

  useEffect(() => {
    if (DEV_AUTH) {
      void SecureStore.getItemAsync(DEV_KEY).then((uid) => {
        devUidCache = uid;
        if (uid) void refresh();
        else setStatus('signed-out');
      });
      return;
    }
    const auth = firebaseAuth();
    if (!auth) {
      setStatus('signed-out');
      return;
    }
    let unsub = () => {};
    void import('firebase/auth').then(({ onIdTokenChanged }) => {
      unsub = onIdTokenChanged(auth, (u) => {
        setEmail(u?.email ?? null);
        setVerified(!!u?.emailVerified);
        if (u) void refresh();
        else {
          setMe(null);
          setStatus('signed-out');
        }
      });
    });
    return () => unsub();
  }, [refresh]);

  const value: SessionValue = {
    status,
    me,
    api,
    email: DEV_AUTH ? (me?.profile.email ?? null) : email,
    emailVerified: DEV_AUTH ? true : emailVerified,
    refresh,
    signOut: async () => {
      if (DEV_AUTH) {
        devUidCache = null;
        await SecureStore.deleteItemAsync(DEV_KEY);
      } else {
        const auth = firebaseAuth();
        if (auth) await (await import('firebase/auth')).signOut(auth);
      }
      setMe(null);
      setStatus('signed-out');
    },
    setDevUser: async (uid) => {
      if (!DEV_AUTH) return;
      devUidCache = uid;
      if (uid) await SecureStore.setItemAsync(DEV_KEY, uid);
      else await SecureStore.deleteItemAsync(DEV_KEY);
      setStatus('loading');
      await refresh();
    },
    can: (p) => !!me?.permissions.includes(p),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}

export function errorMessage(e: unknown) {
  return e instanceof ApiClientError ? e.message : 'Something went wrong. Please try again.';
}
export function fieldErrorsOf(e: unknown): Record<string, string> {
  return e instanceof ApiClientError && e.fields ? e.fields : {};
}
