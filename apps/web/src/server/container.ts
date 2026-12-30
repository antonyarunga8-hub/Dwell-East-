import 'server-only';
import { revalidateTag } from 'next/cache';
import { serverEnv } from './env';
import type { ServiceContext } from './context';
import type { DocStore } from './store/types';
import { MemoryStore } from './store/memory';
import { createDarajaGateway } from './integrations/daraja';
import { createWhatsAppGateway } from './integrations/whatsapp';
import { createEmailGateway } from './integrations/email';
import { createExpoPushGateway } from './integrations/push';
import { createMarketingConnectors } from './integrations/marketing';
import { createAiProvider } from './integrations/ai';
import { getAdminApp } from './firebase-admin';
import { createFirebaseBlobStore, MemoryBlobStore, type BlobStore } from './integrations/blob';

const g = globalThis as unknown as { __dwellStore?: DocStore; __dwellCtx?: ServiceContext; __dwellBlobs?: BlobStore | null };

async function buildBlobs(): Promise<BlobStore | null> {
  const env = serverEnv();
  const fb = await createFirebaseBlobStore(env, getAdminApp);
  if (fb) return fb;
  // In-memory blobs only for local development/tests with the memory store; never in staging/production.
  if (env.DATA_STORE === 'memory' && (env.APP_ENV === 'development' || env.APP_ENV === 'test')) return new MemoryBlobStore(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000');
  return null;
}

async function buildStore(): Promise<DocStore> {
  const env = serverEnv();
  if (env.DATA_STORE === 'firestore') {
    const { getFirestore } = await import('firebase-admin/firestore');
    const { FirestoreStore } = await import('./store/firestore');
    const db = getFirestore(getAdminApp());
    db.settings({ ignoreUndefinedProperties: true });
    return new FirestoreStore(db);
  }
  return new MemoryStore();
}

export async function getContext(): Promise<ServiceContext> {
  if (g.__dwellCtx) return g.__dwellCtx;
  const env = serverEnv();
  g.__dwellStore ??= await buildStore();
  if (g.__dwellBlobs === undefined) g.__dwellBlobs = await buildBlobs();
  g.__dwellCtx = {
    store: g.__dwellStore,
    env,
    now: () => new Date(),
    integrations: {
      daraja: createDarajaGateway(env),
      whatsapp: createWhatsAppGateway(env),
      email: createEmailGateway(env),
      push: createExpoPushGateway(),
      marketing: createMarketingConnectors(env),
      ai: createAiProvider(env),
    },
    blobs: g.__dwellBlobs,
    deleteIdentity: env.DATA_STORE === 'firestore'
      ? async (uid) => {
          const { getAuth } = await import('firebase-admin/auth');
          await getAuth(getAdminApp()).deleteUser(uid).catch((e: { code?: string }) => { if (e.code !== 'auth/user-not-found') throw e; });
        }
      : null,
    revalidate: (tags) => {
      for (const t of tags) {
        try {
          // Immediate expiry: unpublished/archived content and unavailable listings must not be served stale.
          revalidateTag(t, { expire: 0 });
        } catch {
          /* outside a request scope (e.g. scripts) */
        }
      }
    },
  };
  return g.__dwellCtx;
}
