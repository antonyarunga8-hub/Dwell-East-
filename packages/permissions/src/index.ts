import type { Actor, Lead, Payment, Property, Role, Viewing, CrmTask, Agency, SourcingOpportunity } from '@dwell-east/domain';
import { DomainError } from '@dwell-east/domain';

export const PERMISSIONS = [
  // Marketplace
  'property:create', 'property:update:own', 'property:update:agency', 'property:update:any', 'property:moderate', 'property:feature',
  'property:status:own', 'property:status:agency', 'property:status:any',
  // CRM
  'lead:read:own', 'lead:read:agency', 'lead:read:any', 'lead:update:own', 'lead:update:agency', 'lead:update:any',
  'lead:assign:agency', 'lead:assign:any', 'lead:export', 'crm:configure',
  'task:manage:own', 'task:manage:agency',
  'viewing:manage:own', 'viewing:manage:agency', 'viewing:manage:any',
  // Customer
  'favourite:manage:self', 'enquiry:create', 'viewing:request', 'payment:initiate', 'profile:manage:self',
  // Agency
  'agency:create', 'agency:manage:own', 'agency:members:manage', 'agency:approve', 'agency:reports',
  // Commission records
  'commission:read:own', 'commission:manage:agency', 'commission:manage:any',
  // Sourcing (platform team)
  'sourcing:work', 'sourcing:read:any', 'sourcing:assign', 'sourcing:approve',
  // Marketing (platform team)
  'marketing:work', 'marketing:approve', 'marketing:report',
  // Marketing assistant: use it; switch it on and set its spending limit
  'ai:use', 'ai:configure',
  // CMS
  'cms:edit', 'cms:review', 'cms:publish', 'cms:media', 'cms:redirects', 'cms:settings',
  // Admin
  'user:read', 'user:manage', 'role:assign', 'payment:read:any', 'payment:reconcile', 'audit:read', 'reports:platform',
  'notification:monitor', 'settings:manage', 'support:manage', 'integrations:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const CUSTOMER: Permission[] = ['favourite:manage:self', 'enquiry:create', 'viewing:request', 'payment:initiate', 'profile:manage:self', 'agency:create'];
const AGENT: Permission[] = [
  ...CUSTOMER, 'property:create', 'property:update:own', 'property:status:own', 'lead:read:own', 'lead:update:own', 'task:manage:own', 'viewing:manage:own', 'commission:read:own',
];
const AGENCY_ADMIN: Permission[] = [
  ...AGENT, 'property:update:agency', 'property:status:agency', 'lead:read:agency', 'lead:update:agency', 'lead:assign:agency', 'lead:export',
  'task:manage:agency', 'viewing:manage:agency', 'agency:manage:own', 'agency:members:manage', 'agency:reports', 'commission:manage:agency',
];
const CONTENT_EDITOR: Permission[] = [...CUSTOMER, 'cms:edit', 'cms:media'];
const CONTENT_PUBLISHER: Permission[] = [...CONTENT_EDITOR, 'cms:review', 'cms:publish', 'cms:redirects'];
const SOURCING_OFFICER: Permission[] = [...CUSTOMER, 'sourcing:work'];
const SOURCING_MANAGER: Permission[] = [...SOURCING_OFFICER, 'sourcing:read:any', 'sourcing:assign', 'sourcing:approve'];
const MARKETING_SPECIALIST: Permission[] = [...CONTENT_EDITOR, 'marketing:work', 'marketing:report', 'ai:use'];
const MARKETING_MANAGER: Permission[] = [...CONTENT_PUBLISHER, 'marketing:work', 'marketing:report', 'marketing:approve', 'ai:use'];
const PLATFORM_ADMIN: Permission[] = [
  ...AGENCY_ADMIN, ...SOURCING_MANAGER, ...MARKETING_MANAGER, 'commission:manage:any', 'property:update:any', 'property:moderate', 'property:feature', 'property:status:any',
  'lead:read:any', 'lead:update:any', 'lead:assign:any', 'viewing:manage:any', 'crm:configure', 'agency:approve',
  'user:read', 'user:manage', 'payment:read:any', 'payment:reconcile', 'audit:read', 'reports:platform', 'notification:monitor', 'support:manage', 'cms:settings',
];
const SUPER_ADMIN: Permission[] = [...PLATFORM_ADMIN, 'role:assign', 'settings:manage', 'integrations:manage', 'ai:configure'];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  CUSTOMER: new Set(CUSTOMER),
  AGENT: new Set(AGENT),
  AGENCY_ADMIN: new Set(AGENCY_ADMIN),
  CONTENT_EDITOR: new Set(CONTENT_EDITOR),
  CONTENT_PUBLISHER: new Set(CONTENT_PUBLISHER),
  SOURCING_OFFICER: new Set(SOURCING_OFFICER),
  SOURCING_MANAGER: new Set(SOURCING_MANAGER),
  MARKETING_SPECIALIST: new Set(MARKETING_SPECIALIST),
  MARKETING_MANAGER: new Set(MARKETING_MANAGER),
  PLATFORM_ADMIN: new Set(PLATFORM_ADMIN),
  SUPER_ADMIN: new Set(SUPER_ADMIN),
};

export function hasPermission(actor: Actor | null | undefined, permission: Permission): boolean {
  if (!actor) return false;
  return actor.roles.some((r) => ROLE_PERMISSIONS[r]?.has(permission));
}

export function requirePermission(actor: Actor | null | undefined, permission: Permission): asserts actor is Actor {
  if (!actor) throw new DomainError('UNAUTHENTICATED', 'Sign in required');
  if (!hasPermission(actor, permission)) throw new DomainError('FORBIDDEN', `Missing permission ${permission}`);
}

export function isStaff(actor: Actor | null | undefined): boolean {
  return !!actor && actor.roles.some((r) => r === 'PLATFORM_ADMIN' || r === 'SUPER_ADMIN');
}

// ---------------- Resource-level policies ----------------
// Each returns true only when the actor holds the permission AND owns/belongs to the resource. Agency isolation is
// enforced by comparing agencyId; a null agency never matches (independent agents are isolated individually).

const sameAgency = (actor: Actor, agencyId: string | null | undefined) => !!actor.agencyId && !!agencyId && actor.agencyId === agencyId;

export function canEditProperty(actor: Actor, p: Pick<Property, 'agentId' | 'agencyId' | 'ownerUid'>): boolean {
  if (hasPermission(actor, 'property:update:any')) return true;
  if (hasPermission(actor, 'property:update:agency') && sameAgency(actor, p.agencyId)) return true;
  return hasPermission(actor, 'property:update:own') && (actor.agentId === p.agentId || actor.uid === p.ownerUid);
}

export function canChangePropertyStatus(actor: Actor, p: Pick<Property, 'agentId' | 'agencyId' | 'ownerUid'>): boolean {
  if (hasPermission(actor, 'property:status:any')) return true;
  if (hasPermission(actor, 'property:status:agency') && sameAgency(actor, p.agencyId)) return true;
  return hasPermission(actor, 'property:status:own') && (actor.agentId === p.agentId || actor.uid === p.ownerUid);
}

export function canReadLead(actor: Actor, lead: Pick<Lead, 'assignedAgentId' | 'agencyId'>): boolean {
  if (hasPermission(actor, 'lead:read:any')) return true;
  if (hasPermission(actor, 'lead:read:agency') && sameAgency(actor, lead.agencyId)) return true;
  return hasPermission(actor, 'lead:read:own') && !!actor.agentId && actor.agentId === lead.assignedAgentId;
}

export function canUpdateLead(actor: Actor, lead: Pick<Lead, 'assignedAgentId' | 'agencyId'>): boolean {
  if (hasPermission(actor, 'lead:update:any')) return true;
  if (hasPermission(actor, 'lead:update:agency') && sameAgency(actor, lead.agencyId)) return true;
  return hasPermission(actor, 'lead:update:own') && !!actor.agentId && actor.agentId === lead.assignedAgentId;
}

export function canAssignLead(actor: Actor, lead: Pick<Lead, 'agencyId'>, targetAgentAgencyId: string | null): boolean {
  if (hasPermission(actor, 'lead:assign:any')) return true;
  // Agency admins can only assign their agency's leads to their own agency's agents.
  return hasPermission(actor, 'lead:assign:agency') && sameAgency(actor, lead.agencyId) && sameAgency(actor, targetAgentAgencyId);
}

export function canManageViewing(actor: Actor, v: Pick<Viewing, 'agentId' | 'agencyId'>): boolean {
  if (hasPermission(actor, 'viewing:manage:any')) return true;
  if (hasPermission(actor, 'viewing:manage:agency') && sameAgency(actor, v.agencyId)) return true;
  return hasPermission(actor, 'viewing:manage:own') && !!actor.agentId && actor.agentId === v.agentId;
}

/** Customers may see (and cancel) their own viewings. */
export function isViewingCustomer(actor: Actor, v: Pick<Viewing, 'customerUid'>): boolean {
  return !!v.customerUid && v.customerUid === actor.uid;
}

export function canManageTask(actor: Actor, t: Pick<CrmTask, 'assigneeAgentId' | 'agencyId'>): boolean {
  if (isStaff(actor)) return true;
  if (hasPermission(actor, 'task:manage:agency') && sameAgency(actor, t.agencyId)) return true;
  return hasPermission(actor, 'task:manage:own') && !!actor.agentId && actor.agentId === t.assigneeAgentId;
}

/** Officers see what they sourced or were assigned; managers see everything. */
export function canWorkOpportunity(actor: Actor, o: Pick<SourcingOpportunity, 'sourcedBy' | 'assigneeUid'>): boolean {
  if (hasPermission(actor, 'sourcing:read:any')) return true;
  return hasPermission(actor, 'sourcing:work') && (o.assigneeUid === actor.uid || o.sourcedBy === actor.uid);
}

export function canManageCommission(actor: Actor, agencyId: string | null): boolean {
  return hasPermission(actor, 'commission:manage:any') || (hasPermission(actor, 'commission:manage:agency') && sameAgency(actor, agencyId));
}

/** Payment visibility: customers see their own; agents/agency see status for their listings; financial detail is staff-only. */
export function paymentVisibility(actor: Actor, p: Pick<Payment, 'customerUid' | 'agentId' | 'agencyId'>): 'FULL' | 'STATUS_ONLY' | 'NONE' {
  if (hasPermission(actor, 'payment:read:any')) return 'FULL';
  if (p.customerUid === actor.uid) return 'STATUS_ONLY';
  if ((actor.agentId && actor.agentId === p.agentId) || (hasPermission(actor, 'agency:reports') && sameAgency(actor, p.agencyId))) return 'STATUS_ONLY';
  return 'NONE';
}

export function canManageAgency(actor: Actor, agency: Pick<Agency, 'id'>): boolean {
  if (isStaff(actor)) return true;
  return hasPermission(actor, 'agency:manage:own') && actor.agencyId === agency.id;
}

const TEAM_ROLES: Role[] = ['SOURCING_OFFICER', 'SOURCING_MANAGER', 'MARKETING_SPECIALIST', 'MARKETING_MANAGER'];

/** Roles a given actor is allowed to grant. Only SUPER_ADMIN can mint admins; agency admins can only add agents to their agency. */
export function grantableRoles(actor: Actor): Role[] {
  if (hasPermission(actor, 'role:assign')) return ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN', 'CONTENT_EDITOR', 'CONTENT_PUBLISHER', ...TEAM_ROLES, 'PLATFORM_ADMIN', 'SUPER_ADMIN'];
  if (hasPermission(actor, 'user:manage')) return ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN', 'CONTENT_EDITOR', 'CONTENT_PUBLISHER', ...TEAM_ROLES];
  if (hasPermission(actor, 'agency:members:manage')) return ['AGENT', 'AGENCY_ADMIN'];
  return [];
}
