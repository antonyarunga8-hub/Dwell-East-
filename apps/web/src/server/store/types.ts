/**
 * Minimal document-store abstraction over Cloud Firestore. Repositories and services depend on this interface only, so the
 * same business logic runs against Firestore (staging/production, emulator) and the in-memory store (unit/e2e tests and
 * local development without Firebase credentials). Query shapes are restricted to what Firestore supports natively.
 */
export type WhereOp = '==' | '!=' | '<' | '<=' | '>' | '>=' | 'in' | 'array-contains' | 'array-contains-any';
export type Where = [field: string, op: WhereOp, value: unknown];
export interface QuerySpec {
  where?: Where[];
  orderBy?: [field: string, dir: 'asc' | 'desc'][];
  limit?: number;
  offset?: number;
}

export interface Tx {
  get<T>(collection: string, id: string): Promise<T | null>;
  query<T>(collection: string, spec: QuerySpec): Promise<T[]>;
  /** Fails with CONFLICT if the document exists — used for unique mappings (receipts, checkout ids, idempotency keys). */
  create<T extends object>(collection: string, id: string, data: T): void;
  set<T extends object>(collection: string, id: string, data: T): void;
  update(collection: string, id: string, patch: Record<string, unknown>): void;
  delete(collection: string, id: string): void;
}

export interface DocStore {
  readonly kind: 'firestore' | 'memory';
  get<T>(collection: string, id: string): Promise<T | null>;
  getMany<T>(collection: string, ids: string[]): Promise<T[]>;
  query<T>(collection: string, spec?: QuerySpec): Promise<T[]>;
  count(collection: string, where?: Where[]): Promise<number>;
  create<T extends object>(collection: string, id: string, data: T): Promise<void>;
  set<T extends object>(collection: string, id: string, data: T): Promise<void>;
  update(collection: string, id: string, patch: Record<string, unknown>): Promise<void>;
  delete(collection: string, id: string): Promise<void>;
  /** Reads must happen before writes (Firestore rule). The function may be retried on contention. */
  transaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R>;
}

export const COLLECTIONS = {
  users: 'users',
  agencies: 'agencies',
  agencyInvitations: 'agency_invitations',
  agents: 'agents',
  properties: 'properties',
  propertyStatusHistory: 'property_status_history',
  verificationRecords: 'verification_records',
  locations: 'locations',
  enquiries: 'enquiries',
  leads: 'leads',
  leadAssignments: 'lead_assignments',
  crmActivities: 'crm_activities',
  crmTasks: 'crm_tasks',
  viewings: 'viewing_requests',
  agentSlots: 'agent_slots',
  payments: 'payments',
  paymentIdempotency: 'payment_idempotency',
  paymentCheckouts: 'payment_checkouts',
  paymentReceipts: 'payment_receipts',
  paymentEvents: 'payment_events',
  notifications: 'notifications',
  pushTokens: 'push_tokens',
  favourites: 'favourites',
  savedSearches: 'saved_searches',
  auditLogs: 'audit_logs',
  domainEvents: 'domain_events',
  automationRules: 'automation_rules',
  automationExecutions: 'automation_executions',
  cmsDocuments: 'cms_documents',
  cmsRevisions: 'cms_revisions',
  cmsRedirects: 'cms_redirects',
  mediaAssets: 'media_assets',
  supportTickets: 'support_tickets',
  analyticsEvents: 'analytics_events',
  rateLimits: 'rate_limits',
  settings: 'platform_settings',
  marketingPlans: 'marketing_plans',
  marketingNiches: 'marketing_niches',
  nicheEvidence: 'niche_evidence',
  postRevisions: 'marketing_post_revisions',
  marketingComments: 'marketing_comments',
  aiRuns: 'ai_runs',
  aiUsage: 'ai_usage',
  agentTimeOff: 'agent_time_off',
  commissions: 'commissions',
  sourcingOpportunities: 'sourcing_opportunities',
  sourcingActivities: 'sourcing_activities',
  campaigns: 'campaigns',
  campaignSpend: 'campaign_spend',
  marketingPosts: 'marketing_posts',
  marketingEmails: 'marketing_emails',
  marketingDeliveries: 'marketing_deliveries',
  marketingResponsibilities: 'marketing_responsibilities',
  marketingTasks: 'marketing_tasks',
  marketingConsents: 'marketing_consents',
  marketingConnections: 'marketing_connections',
  campaignStages: 'campaign_stages',
  campaignReports: 'campaign_reports',
  publishAttempts: 'publish_attempts',
  jobStates: 'job_states',
  jobRuns: 'job_runs',
} as const;
