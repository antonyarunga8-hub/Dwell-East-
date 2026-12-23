import type {
  Property, Agent, Agency, Lead, CrmActivity, CrmTask, Viewing, Payment, Notification, UserProfile, Location, CmsDocument, CmsRevision,
  PaymentStatus, DomainErrorCode,
} from '@dwell-east/domain';

/** Standard API envelope used by every Route Handler (web) and consumed by the shared api-client (web + mobile). */
export type ApiSuccess<T> = { ok: true; data: T };
export type ApiFailure = { ok: false; error: { code: DomainErrorCode; message: string; fields?: Record<string, string> } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Public projection of a property: no owner uid, verification evidence or internal fields. */
export type PublicProperty = Pick<
  Property,
  | 'id' | 'slug' | 'reference' | 'title' | 'description' | 'listingType' | 'propertyType' | 'status' | 'priceMinor' | 'currency' | 'pricePeriod'
  | 'bedrooms' | 'bathrooms' | 'sizeSqm' | 'furnishing' | 'amenities' | 'locationId' | 'locationLabel' | 'estate' | 'geo' | 'media'
  | 'agentId' | 'agencyId' | 'verification' | 'availableFrom' | 'featured' | 'publishedAt' | 'updatedAt'
>;

export type PublicAgent = Pick<Agent, 'id' | 'slug' | 'displayName' | 'bio' | 'photoUrl' | 'agencyId' | 'verification' | 'serviceLocationIds'> & {
  /** Contact details only exposed on listing/agent pages, never in bulk lists. */
  phone?: string;
  email?: string;
};
export type PublicAgency = Pick<Agency, 'id' | 'slug' | 'name' | 'description' | 'logoUrl' | 'verification'>;

export interface PropertyDetail {
  property: PublicProperty;
  agent: PublicAgent | null;
  agency: PublicAgency | null;
  location: Location | null;
  similar: PublicProperty[];
}

export interface SearchSuggestion {
  kind: 'location' | 'property';
  label: string;
  sublabel?: string;
  href: string;
}

export interface EnquiryResult { enquiryId: string; leadId: string }
export interface ViewingResult { viewing: Viewing }

/** Payment status as visible to a customer/agent (no raw provider payloads). */
export interface PaymentStatusView {
  paymentId: string;
  status: PaymentStatus;
  amountMinor: number;
  purpose: Payment['purpose'];
  propertyId: string;
  mpesaReceiptNumber: string | null;
  failureReason: string | null;
  initiatedAt: string;
  completedAt: string | null;
}

export interface LeadDetail {
  lead: Lead;
  activities: CrmActivity[];
  tasks: CrmTask[];
  viewings: Viewing[];
  properties: PublicProperty[];
  assignmentHistory: { toAgentId: string | null; fromAgentId: string | null; reason: string; at: string }[];
}

export interface AgentDashboardSummary {
  openLeads: number;
  newLeads: number;
  overdueTasks: number;
  upcomingViewings: Viewing[];
  listingsByStatus: Record<string, number>;
  conversionRate: number | null;
}

/** Customer-facing enquiry (no internal CRM score/routing data). */
export interface CustomerEnquiry {
  id: string;
  stage: Lead['stage'];
  source: Lead['source'];
  property: PublicProperty | null;
  createdAt: string;
  lastActivityAt: string;
}
export interface CustomerEnquiryDetail {
  enquiry: CustomerEnquiry | undefined;
  history: { id: string; type: string; summary: string; body: string | null; at: string }[];
}
export interface CustomerViewing extends Viewing {
  property: PublicProperty | null;
}

export interface MeResponse {
  profile: UserProfile;
  permissions: string[];
}

export interface CmsDocumentWithRevision {
  document: CmsDocument;
  revision: CmsRevision;
}

export type { Notification };

/** Route catalogue (documentation/api/README.md is generated from the same list). */
export const API_ROUTES = {
  search: 'GET /api/v1/properties',
  suggestions: 'GET /api/v1/search/suggestions',
  property: 'GET /api/v1/properties/{idOrSlug}',
  createProperty: 'POST /api/v1/properties',
  updateProperty: 'PATCH /api/v1/properties/{id}',
  submitProperty: 'POST /api/v1/properties/{id}/submit',
  propertyStatus: 'POST /api/v1/properties/{id}/status',
  moderateProperty: 'POST /api/v1/admin/properties/{id}/moderation',
  enquiries: 'POST /api/v1/enquiries',
  viewings: 'POST /api/v1/viewings',
  viewingAction: 'POST /api/v1/viewings/{id}/actions',
  favourites: 'GET|POST|DELETE /api/v1/me/favourites',
  me: 'GET|PATCH /api/v1/me',
  myEnquiries: 'GET /api/v1/me/enquiries',
  myViewings: 'GET /api/v1/me/viewings',
  myPayments: 'GET /api/v1/me/payments',
  myNotifications: 'GET|POST /api/v1/me/notifications',
  accountDeletion: 'POST /api/v1/me/deletion-request',
  leads: 'GET|POST /api/v1/crm/leads',
  lead: 'GET /api/v1/crm/leads/{id}',
  leadStage: 'POST /api/v1/crm/leads/{id}/stage',
  leadAssign: 'POST /api/v1/crm/leads/{id}/assign',
  leadActivities: 'POST /api/v1/crm/leads/{id}/activities',
  tasks: 'GET|POST /api/v1/crm/tasks',
  task: 'PATCH /api/v1/crm/tasks/{id}',
  agentDashboard: 'GET /api/v1/crm/dashboard',
  paymentInitiate: 'POST /api/v1/payments/stk-push',
  paymentStatus: 'GET /api/v1/payments/{paymentId}',
  darajaCallback: 'POST /api/v1/payments/daraja/callback/{token}',
  cmsDocuments: 'GET|POST /api/v1/cms/documents',
  cmsDocument: 'GET|PUT /api/v1/cms/documents/{id}',
  cmsWorkflow: 'POST /api/v1/cms/documents/{id}/workflow',
  cmsRevisions: 'GET /api/v1/cms/documents/{id}/revisions',
  health: 'GET /api/health',
} as const;
