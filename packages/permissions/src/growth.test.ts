import { describe, expect, it } from 'vitest';
import type { Actor, Role } from '@dwell-east/domain';
import { canManageCommission, canWorkOpportunity, grantableRoles, hasPermission } from './index';

const as = (role: Role, extra: Partial<Actor> = {}): Actor => ({ uid: `u-${role}`, roles: [role], ...extra });

describe('sourcing and marketing teams', () => {
  it('officers and specialists cannot approve', () => {
    expect(hasPermission(as('SOURCING_OFFICER'), 'sourcing:approve')).toBe(false);
    expect(hasPermission(as('SOURCING_MANAGER'), 'sourcing:approve')).toBe(true);
    expect(hasPermission(as('MARKETING_SPECIALIST'), 'marketing:approve')).toBe(false);
    expect(hasPermission(as('MARKETING_SPECIALIST'), 'cms:publish')).toBe(false);
    expect(hasPermission(as('MARKETING_MANAGER'), 'marketing:approve')).toBe(true);
  });
  it('gives the teams no access to leads, moderation or users, and agents none to the teams', () => {
    for (const r of ['SOURCING_OFFICER', 'SOURCING_MANAGER', 'MARKETING_SPECIALIST', 'MARKETING_MANAGER'] as const) for (const p of ['lead:read:own', 'property:moderate', 'user:manage', 'commission:read:own'] as const) expect(hasPermission(as(r), p), `${r} ${p}`).toBe(false);
    for (const r of ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN'] as const) for (const p of ['sourcing:work', 'marketing:work', 'marketing:report'] as const) expect(hasPermission(as(r), p), `${r} ${p}`).toBe(false);
  });
  it('shows an officer only what they sourced or were given', () => {
    const me = as('SOURCING_OFFICER');
    expect(canWorkOpportunity(me, { sourcedBy: me.uid, assigneeUid: null })).toBe(true);
    expect(canWorkOpportunity(me, { sourcedBy: 'x', assigneeUid: me.uid })).toBe(true);
    expect(canWorkOpportunity(me, { sourcedBy: 'x', assigneeUid: 'y' })).toBe(false);
    expect(canWorkOpportunity(as('CUSTOMER'), { sourcedBy: 'u-CUSTOMER', assigneeUid: null })).toBe(false);
  });
  it('keeps commission inside the agency', () => {
    const boss = as('AGENCY_ADMIN', { agencyId: 'a1' });
    expect(canManageCommission(boss, 'a1')).toBe(true);
    expect(canManageCommission(boss, 'a2')).toBe(false);
    expect(canManageCommission(boss, null)).toBe(false);
    expect(canManageCommission(as('AGENT', { agencyId: 'a1' }), 'a1')).toBe(false);
  });
  it('lets only administrators grant team roles', () => {
    expect(grantableRoles(as('PLATFORM_ADMIN'))).toContain('MARKETING_MANAGER');
    expect(grantableRoles(as('AGENCY_ADMIN'))).not.toContain('SOURCING_OFFICER');
    expect(grantableRoles(as('SOURCING_MANAGER'))).toEqual([]);
  });
});
