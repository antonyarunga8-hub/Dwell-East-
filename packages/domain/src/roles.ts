export const ROLES = ['CUSTOMER', 'AGENT', 'AGENCY_ADMIN', 'CONTENT_EDITOR', 'CONTENT_PUBLISHER', 'SOURCING_OFFICER', 'SOURCING_MANAGER', 'MARKETING_SPECIALIST', 'MARKETING_MANAGER', 'PLATFORM_ADMIN', 'SUPER_ADMIN'] as const;
export type Role = (typeof ROLES)[number];

/** The authenticated principal performing an action. Derived server-side from a verified token. */
export interface Actor {
  uid: string;
  roles: Role[];
  /** Agency the actor belongs to (agents and agency admins). */
  agencyId?: string | null;
  /** Agent profile id when the actor is an agent. */
  agentId?: string | null;
  emailVerified?: boolean;
}

export const SYSTEM_ACTOR: Actor = { uid: 'system', roles: ['SUPER_ADMIN'] };
