import 'server-only';
import type { Firestore, Query, DocumentData, Transaction } from 'firebase-admin/firestore';
import { DomainError } from '@dwell-east/domain';
import type { DocStore, QuerySpec, Tx, Where } from './types';

/** Firestore implementation. Uses Admin SDK (bypasses security rules — all authorisation happens in services). */
export class FirestoreStore implements DocStore {
  readonly kind = 'firestore' as const;
  constructor(private readonly db: Firestore) {}

  private build(collection: string, spec: QuerySpec = {}): Query<DocumentData> {
    let q: Query<DocumentData> = this.db.collection(collection);
    for (const [f, op, v] of spec.where ?? []) q = q.where(f, op, v);
    for (const [f, d] of spec.orderBy ?? []) q = q.orderBy(f, d);
    if (spec.offset) q = q.offset(spec.offset);
    if (spec.limit != null) q = q.limit(spec.limit);
    return q;
  }

  async get<T>(collection: string, id: string) {
    const s = await this.db.collection(collection).doc(id).get();
    return s.exists ? (s.data() as T) : null;
  }
  async getMany<T>(collection: string, ids: string[]) {
    if (ids.length === 0) return [];
    const refs = ids.map((id) => this.db.collection(collection).doc(id));
    const snaps = await this.db.getAll(...refs);
    return snaps.filter((s) => s.exists).map((s) => s.data() as T);
  }
  async query<T>(collection: string, spec?: QuerySpec) {
    const s = await this.build(collection, spec).get();
    return s.docs.map((d) => d.data() as T);
  }
  async count(collection: string, where: Where[] = []) {
    const s = await this.build(collection, { where }).count().get();
    return s.data().count;
  }
  async create<T extends object>(collection: string, id: string, data: T) {
    try {
      await this.db.collection(collection).doc(id).create(data as DocumentData);
    } catch (e) {
      if ((e as { code?: number }).code === 6) throw new DomainError('CONFLICT', `Document ${collection}/${id} already exists`);
      throw e;
    }
  }
  async set<T extends object>(collection: string, id: string, data: T) {
    await this.db.collection(collection).doc(id).set(data as DocumentData);
  }
  async update(collection: string, id: string, patch: Record<string, unknown>) {
    await this.db.collection(collection).doc(id).update(patch);
  }
  async delete(collection: string, id: string) {
    await this.db.collection(collection).doc(id).delete();
  }
  async transaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    try {
      return await this.db.runTransaction(async (t: Transaction) => {
        const tx: Tx = {
          get: async <T,>(c: string, id: string) => {
            const s = await t.get(this.db.collection(c).doc(id));
            return s.exists ? (s.data() as T) : null;
          },
          query: async <T,>(c: string, spec: QuerySpec) => (await t.get(this.build(c, spec))).docs.map((d) => d.data() as T),
          create: (c, id, data) => void t.create(this.db.collection(c).doc(id), data as DocumentData),
          set: (c, id, data) => void t.set(this.db.collection(c).doc(id), data as DocumentData),
          update: (c, id, patch) => void t.update(this.db.collection(c).doc(id), patch),
          delete: (c, id) => void t.delete(this.db.collection(c).doc(id)),
        };
        return fn(tx);
      });
    } catch (e) {
      // ALREADY_EXISTS from tx.create on commit → unique-mapping conflict
      if ((e as { code?: number }).code === 6) throw new DomainError('CONFLICT', 'Unique constraint violated');
      throw e;
    }
  }
}
