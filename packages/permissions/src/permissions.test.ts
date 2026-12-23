import { describe, expect, it } from 'vitest';
import type { Actor } from '@dwell-east/domain';
import { canAssignLead, canEditProperty, canReadLead, canChangePropertyStatus, grantableRoles, hasPermission, paymentVisibility, ROLE_PERMISSIONS, requirePermission } from './index';

const customer: Actor = { uid: 'c1', roles: ['CUSTOMER'] };
const agentA: Actor = { uid: 'u-a', roles: ['AGENT'], agentId: 'ag-a', agencyId: 'agency-1' };
const agentB: Actor = { uid: 'u-b', roles: ['AGENT'], agentId: 'ag-b', agencyId: 'agency-1' };
const otherAgencyAdmin: Actor = { uid: 'u-x', roles: ['AGENCY_ADMIN'], agentId: 'ag-x', agencyId: 'agency-2' };
const agencyAdmin: Actor = { uid: 'u-adm', roles: ['AGENCY_ADMIN'], agentId: 'ag-adm', agencyId: 'agency-1' };
const editor: Actor = { uid: 'e', roles: ['CONTENT_EDITOR'] };
const admin: Actor = { uid: 'p', roles: ['PLATFORM_ADMIN'] };
const superAdmin: Actor = { uid: 's', roles: ['SUPER_ADMIN'] };

const property = { agentId: 'ag-a', agencyId: 'agency-1', ownerUid: 'u-a' };
const lead = { assignedAgentId: 'ag-a', agencyId: 'agency-1' };

describe('role matrix', () => {
  it('is cumulative where expected', () => {
    for (const p of ROLE_PERMISSIONS.AGENT) expect(ROLE_PERMISSIONS.AGENCY_ADMIN.has(p)).toBe(true);
    for (const p of ROLE_PERMISSIONS.PLATFORM_ADMIN) expect(ROLE_PERMISSIONS.SUPER_ADMIN.has(p)).toBe(true);
  });
  it('keeps moderation and publishing away from agents and editors', () => {
    expect(hasPermission(agentA, 'property:moderate')).toBe(false);
    expect(hasPermission(agencyAdmin, 'property:moderate')).toBe(false);
    expect(hasPermission(editor, 'cms:publish')).toBe(false);
    expect(hasPermission(customer, 'cms:edit')).toBe(false);
    expect(hasPermission(admin, 'role:assign')).toBe(false);
  });
  it('requirePermission distinguishes unauthenticated from forbidden', () => {
    expect(() => requirePermission(null, 'enquiry:create')).toThrow(/Sign in/);
    expect(() => requirePermission(customer, 'property:moderate')).toThrow(/Missing permission/);
  });
});

describe('resource ownership', () => {
  it('agents edit only their own listings', () => {
    expect(canEditProperty(agentA, property)).toBe(true);
    expect(canEditProperty(agentB, property)).toBe(false);
    expect(canChangePropertyStatus(agentB, property)).toBe(false);
  });
  it('agency admins edit agency listings but not other agencies', () => {
    expect(canEditProperty(agencyAdmin, property)).toBe(true);
    expect(canEditProperty(otherAgencyAdmin, property)).toBe(false);
  });
  it('isolates leads', () => {
    expect(canReadLead(agentA, lead)).toBe(true);
    expect(canReadLead(agentB, lead)).toBe(false);
    expect(canReadLead(agencyAdmin, lead)).toBe(true);
    expect(canReadLead(otherAgencyAdmin, lead)).toBe(false);
    expect(canReadLead(customer, lead)).toBe(false);
    expect(canReadLead(admin, lead)).toBe(true);
  });
  it('agency admins cannot assign leads across agencies', () => {
    expect(canAssignLead(agencyAdmin, lead, 'agency-1')).toBe(true);
    expect(canAssignLead(agencyAdmin, lead, 'agency-2')).toBe(false);
    expect(canAssignLead(agentA, lead, 'agency-1')).toBe(false);
  });
  it('restricts payment detail', () => {
    const pay = { customerUid: 'c1', agentId: 'ag-a', agencyId: 'agency-1' };
    expect(paymentVisibility(customer, pay)).toBe('STATUS_ONLY');
    expect(paymentVisibility(agentA, pay)).toBe('STATUS_ONLY');
    expect(paymentVisibility(agentB, pay)).toBe('NONE');
    expect(paymentVisibility(admin, pay)).toBe('FULL');
  });
  it('limits role grants', () => {
    expect(grantableRoles(agencyAdmin)).toEqual(['AGENT', 'AGENCY_ADMIN']);
    expect(grantableRoles(admin)).not.toContain('SUPER_ADMIN');
    expect(grantableRoles(superAdmin)).toContain('SUPER_ADMIN');
    expect(grantableRoles(customer)).toEqual([]);
  });
});
