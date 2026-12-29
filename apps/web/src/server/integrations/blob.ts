import type { ServerEnv } from '@dwell-east/config';

/** Binary object storage for uploaded images. Firebase Storage in deployed environments; in-memory for local dev/tests. */
export interface BlobStore {
  readonly kind: 'firebase-storage' | 'memory';
  put(path: string, bytes: Uint8Array, contentType: string): Promise<{ url: string }>;
  delete(path: string): Promise<void>;
  /** Sensitive files (IDs, ownership papers): no public URL; readable only through a permission-checked API route. */
  putPrivate(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  getPrivate(path: string): Promise<Uint8Array | null>;
}

/** Development/test only: blobs held in process memory and served by /api/v1/media/blob/[...path]. Lost on restart. */
export class MemoryBlobStore implements BlobStore {
  readonly kind = 'memory' as const;
  readonly blobs = new Map<string, { bytes: Uint8Array; contentType: string }>();
  constructor(private readonly baseUrl: string) {}
  async put(path: string, bytes: Uint8Array, contentType: string) {
    this.blobs.set(path, { bytes, contentType });
    return { url: `${this.baseUrl.replace(/\/$/, '')}/api/v1/media/blob/${path}` };
  }
  async delete(path: string) {
    this.blobs.delete(path);
    this.privateBlobs.delete(path);
  }
  // Kept apart from `blobs`, which the public development route serves.
  private readonly privateBlobs = new Map<string, Uint8Array>();
  async putPrivate(path: string, bytes: Uint8Array) {
    this.privateBlobs.set(path, bytes);
  }
  async getPrivate(path: string) {
    return this.privateBlobs.get(path) ?? null;
  }
}

export async function createFirebaseBlobStore(env: ServerEnv, getApp: () => import('firebase-admin/app').App): Promise<BlobStore | null> {
  if (!env.FIREBASE_STORAGE_BUCKET) return null;
  const { getStorage } = await import('firebase-admin/storage');
  const bucket = getStorage(getApp()).bucket(env.FIREBASE_STORAGE_BUCKET);
  return {
    kind: 'firebase-storage',
    async put(path, bytes, contentType) {
      const file = bucket.file(path);
      // Download token gives a stable public URL for published media without making the bucket public.
      const token = crypto.randomUUID();
      await file.save(Buffer.from(bytes), { contentType, resumable: false, metadata: { cacheControl: 'public, max-age=31536000, immutable', metadata: { firebaseStorageDownloadTokens: token } } });
      return { url: `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media&token=${token}` };
    },
    async delete(path) {
      await bucket.file(path).delete({ ignoreNotFound: true });
    },
    async putPrivate(path, bytes, contentType) {
      // No download token, so there is no shareable URL; Storage rules deny all client reads of this path.
      await bucket.file(path).save(Buffer.from(bytes), { contentType, resumable: false, metadata: { cacheControl: 'private, no-store' } });
    },
    async getPrivate(path) {
      const file = bucket.file(path);
      if (!(await file.exists())[0]) return null;
      return new Uint8Array((await file.download())[0]);
    },
  };
}
