import { DomainError } from '@dwell-east/domain';
import type { DocStore, QuerySpec, Tx, Where } from './types';

/**
 * In-memory DocStore for tests and credential-free local development. NOT persistent and NOT for staging/production
 * (enforced by loadServerEnv). Transactions are serialised with a mutex and roll back on error, giving the same
 * atomicity guarantees the services rely on from Firestore.
 */
type Data = Map<string, Map<string, Record<string, unknown>>>;

const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));

function getField(doc: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), doc);
}

function cmp(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  return (a as number | string) < (b as number | string) ? -1 : 1;
}

function matches(doc: Record<string, unknown>, [field, op, value]: Where): boolean {
  const v = getField(doc, field);
  switch (op) {
    case '==': return v === value;
    case '!=': return v !== value && v !== undefined;
    case '<': return v != null && cmp(v, value) < 0;
    case '<=': return v != null && cmp(v, value) <= 0;
    case '>': return v != null && cmp(v, value) > 0;
    case '>=': return v != null && cmp(v, value) >= 0;
    case 'in': return Array.isArray(value) && value.includes(v);
    case 'array-contains': return Array.isArray(v) && v.includes(value);
    case 'array-contains-any': return Array.isArray(v) && Array.isArray(value) && value.some((x) => v.includes(x));
  }
}

function runQuery(col: Map<string, Record<string, unknown>> | undefined, spec: QuerySpec = {}) {
  let rows = [...(col?.values() ?? [])].filter((d) => (spec.where ?? []).every((w) => matches(d, w)));
  if (spec.orderBy?.length) {
    rows = rows.sort((a, b) => {
      for (const [f, dir] of spec.orderBy!) {
        const c = cmp(getField(a, f), getField(b, f));
        if (c !== 0) return dir === 'asc' ? c : -c;
      }
      return 0;
    });
  }
  const start = spec.offset ?? 0;
  rows = rows.slice(start, spec.limit != null ? start + spec.limit : undefined);
  return rows.map(clone);
}

function applyPatch(doc: Record<string, unknown>, patch: Record<string, unknown>) {
  for (const [path, value] of Object.entries(patch)) {
    const keys = path.split('.');
    let target = doc;
    for (const k of keys.slice(0, -1)) {
      if (typeof target[k] !== 'object' || target[k] === null) target[k] = {};
      target = target[k] as Record<string, unknown>;
    }
    target[keys[keys.length - 1]!] = clone(value);
  }
}

export class MemoryStore implements DocStore {
  readonly kind = 'memory' as const;
  private data: Data = new Map();
  private lock: Promise<void> = Promise.resolve();

  private col(name: string) {
    let c = this.data.get(name);
    if (!c) this.data.set(name, (c = new Map()));
    return c;
  }

  reset() {
    this.data = new Map();
  }

  async get<T>(collection: string, id: string): Promise<T | null> {
    return (clone(this.data.get(collection)?.get(id)) as T) ?? null;
  }
  async getMany<T>(collection: string, ids: string[]): Promise<T[]> {
    return ids.map((id) => clone(this.data.get(collection)?.get(id))).filter(Boolean) as T[];
  }
  async query<T>(collection: string, spec?: QuerySpec): Promise<T[]> {
    return runQuery(this.data.get(collection), spec) as T[];
  }
  async count(collection: string, where: Where[] = []): Promise<number> {
    return runQuery(this.data.get(collection), { where }).length;
  }
  async create<T extends object>(collection: string, id: string, data: T) {
    await this.transaction(async (tx) => tx.create(collection, id, data));
  }
  async set<T extends object>(collection: string, id: string, data: T) {
    this.col(collection).set(id, clone(data) as Record<string, unknown>);
  }
  async update(collection: string, id: string, patch: Record<string, unknown>) {
    await this.transaction(async (tx) => tx.update(collection, id, patch));
  }
  async delete(collection: string, id: string) {
    this.data.get(collection)?.delete(id);
  }

  async transaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    const prev = this.lock;
    let release!: () => void;
    this.lock = new Promise((r) => (release = r));
    await prev;
    const writes: (() => void)[] = [];
    const pendingCreates = new Set<string>();
    const pendingDeletes = new Set<string>();
    const tx: Tx = {
      get: async <T,>(c: string, id: string) => (clone(this.data.get(c)?.get(id)) as T) ?? null,
      query: async <T,>(c: string, spec: QuerySpec) => runQuery(this.data.get(c), spec) as T[],
      create: (c, id, data) => {
        const key = `${c}/${id}`;
        if ((this.data.get(c)?.has(id) && !pendingDeletes.has(key)) || pendingCreates.has(key)) throw new DomainError('CONFLICT', `Document ${key} already exists`);
        pendingCreates.add(key);
        writes.push(() => this.col(c).set(id, clone(data) as Record<string, unknown>));
      },
      set: (c, id, data) => writes.push(() => this.col(c).set(id, clone(data) as Record<string, unknown>)),
      update: (c, id, patch) => {
        writes.push(() => {
          const doc = this.col(c).get(id);
          if (!doc) throw new DomainError('NOT_FOUND', `Document ${c}/${id} not found`);
          const next = clone(doc);
          applyPatch(next, patch);
          this.col(c).set(id, next); // replace, never mutate: keeps rollback snapshots valid
        });
      },
      // Like Firestore, deleting then re-creating the same id in one transaction is allowed (overlapping reschedules).
      delete: (c, id) => {
        pendingDeletes.add(`${c}/${id}`);
        writes.push(() => this.data.get(c)?.delete(id));
      },
    };
    try {
      const result = await fn(tx);
      const snapshot = new Map([...this.data].map(([k, v]) => [k, new Map(v)]));
      try {
        writes.forEach((w) => w());
      } catch (e) {
        this.data = snapshot;
        throw e;
      }
      return result;
    } finally {
      release();
    }
  }
}
