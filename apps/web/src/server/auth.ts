import 'server-only';
import type { Actor, UserProfile } from '@dwell-east/domain';
import { DomainError } from '@dwell-east/domain';
import type { ServiceContext } from './context';
import { COLLECTIONS } from './store/types';

export interface VerifiedIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

/**
 * Resolve the caller from the Authorization header. Roles come from the server-side `users` profile (the source of truth,
 * revocable immediately), never from client input. Development identity (x-dev-user) is honoured only when
 * DEV_AUTH_ENABLED=true, which loadServerEnv refuses outside development/test.
 */
export async function verifyRequestIdentity(ctx: ServiceContext, headers: Headers): Promise<VerifiedIdentity | null> {
  if (ctx.env.DEV_AUTH_ENABLED) {
    const devUid = headers.get('x-dev-user');
    if (devUid) {
      const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, devUid);
      if (!profile) throw new DomainError('UNAUTHENTICATED', 'Unknown development user');
      return { uid: profile.uid, email: profile.email, emailVerified: true, name: profile.displayName };
    }
  }
  const authz = headers.get('authorization');
  if (!authz?.startsWith('Bearer ')) return null;
  const token = authz.slice(7);
  const { getAuth } = await import('firebase-admin/auth');
  const { getAdminApp } = await import('./firebase-admin');
  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token, true);
    return { uid: decoded.uid, email: decoded.email ?? null, emailVerified: !!decoded.email_verified, name: (decoded.name as string) ?? null };
  } catch {
    throw new DomainError('UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
  }
}

export async function actorFromIdentity(ctx: ServiceContext, id: VerifiedIdentity | null): Promise<Actor | null> {
  if (!id) return null;
  const profile = await ctx.store.get<UserProfile>(COLLECTIONS.users, id.uid);
  if (!profile) return { uid: id.uid, roles: [], emailVerified: id.emailVerified }; // signed in, registration incomplete
  if (profile.status === 'SUSPENDED' || profile.status === 'DELETED') throw new DomainError('FORBIDDEN', 'This account is not active');
  return { uid: profile.uid, roles: profile.roles, agencyId: profile.agencyId, agentId: profile.agentId, emailVerified: id.emailVerified };
}
