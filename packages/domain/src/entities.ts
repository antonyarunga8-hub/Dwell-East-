import type { Role } from './roles';
import type { Amenity, Furnishing, ListingType, PropertyStatus, PropertyType, VerificationStatus } from './property';
import type { LeadSource, LeadStage, LostReason } from './lead';
import type { ViewingStatus } from './viewing';
import type { PaymentPurpose, PaymentStatus } from './payment';
import type { CmsBlock, CmsDocumentType, CmsSeo, CmsStatus } from './cms';
import type { ActivityType, TaskPriority, TaskStatus, TaskType } from './crm-task';
import type { NotificationChannel } from './automation';
import type { RoutingStrategy } from './lead-assignment';
import type { Attribution } from './marketing';
import type { AssetRecord } from './marketing-content';
import type { NicheId } from './marketing-niches';

/** ISO-8601 strings at the API boundary; Firestore Timestamps are converted in the repository layer. */
type Iso = string;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  roles: Role[];
  agencyId: string | null;
  agentId: string | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETION_REQUESTED' | 'DELETED';
  notificationPreferences: Record<NotificationChannel, boolean> & { marketing: boolean };
  /** WhatsApp messages are sent only with explicit opt-in (provider requirement). */
  whatsappOptIn: { granted: boolean; at: Iso | null };
  consents: { termsVersion: string; privacyVersion: string; acceptedAt: Iso } | null;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface Agency {
  id: string;
  slug: string;
  name: string;
  description: string;
  logoUrl: string | null;
  email: string;
  phone: string;
  registrationNumber: string | null;
  verification: VerificationStatus;
  status: 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED';
  routing: { strategy: RoutingStrategy; fallback: Exclude<RoutingStrategy, 'LISTING_AGENT'>; escalationMinutes: number };
  createdAt: Iso;
  updatedAt: Iso;
}

export interface AgencyInvitation {
  id: string;
  agencyId: string;
  email: string;
  role: 'AGENT' | 'AGENCY_ADMIN';
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  tokenHash: string;
  invitedBy: string;
  expiresAt: Iso;
  createdAt: Iso;
}

export interface Agent {
  id: string;
  uid: string;
  slug: string;
  displayName: string;
  bio: string;
  photoUrl: string | null;
  phone: string;
  email: string;
  agencyId: string | null;
  /** e.g. EARB registration number; verification policy pending client approval. */
  licenceNumber: string | null;
  verification: VerificationStatus;
  active: boolean;
  acceptingLeads: boolean;
  serviceLocationIds: string[];
  openLeadCount: number;
  lastAssignedAt: Iso | null;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface PropertyMedia {
  id: string;
  url: string;
  storagePath: string;
  width: number;
  height: number;
  alt: string;
  order: number;
  /** Uploader attests they hold rights to the image (no AI imagery as real inventory). */
  rightsAttested: boolean;
}

export interface Property {
  id: string;
  slug: string;
  reference: string;
  title: string;
  description: string;
  listingType: ListingType;
  propertyType: PropertyType;
  status: PropertyStatus;
  priceMinor: number;
  currency: 'KES' | 'USD';
  /** For rentals: price period. */
  pricePeriod: 'MONTH' | 'TOTAL';
  bedrooms: number;
  bathrooms: number;
  sizeSqm: number | null;
  furnishing: Furnishing;
  amenities: Amenity[];
  locationId: string;
  /** Denormalised for search: ancestors + self, e.g. [county, subcounty, neighbourhood]. */
  locationPath: string[];
  locationLabel: string;
  estate: string | null;
  addressLine: string | null;
  geo: { lat: number; lng: number } | null;
  media: PropertyMedia[];
  agentId: string;
  agencyId: string | null;
  ownerUid: string;
  verification: VerificationStatus;
  verificationEvidenceIds: string[];
  availableFrom: Iso | null;
  featured: boolean;
  /** Lowercased tokens of title/estate/location for prefix search. */
  searchTokens: string[];
  rejectionReason: string | null;
  publishedAt: Iso | null;
  expiresAt: Iso | null;
  createdAt: Iso;
  updatedAt: Iso;
  version: number;
  /** Set when the listing came through the sourcing pipeline (internal). */
  sourcingOpportunityId?: string | null;
}

export interface PropertyStatusHistory {
  id: string;
  propertyId: string;
  from: PropertyStatus | null;
  to: PropertyStatus;
  actorUid: string;
  note: string | null;
  at: Iso;
}

export interface Enquiry {
  id: string;
  propertyId: string;
  leadId: string;
  customerUid: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  message: string;
  source: LeadSource;
  consentToContact: boolean;
  attribution?: Attribution | null;
  createdAt: Iso;
}

export interface Lead {
  id: string;
  dedupKey: string | null;
  customerUid: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  stage: LeadStage;
  stageEnteredAt: Iso;
  source: LeadSource;
  campaign: string | null;
  /** Matched Dwell East campaign; first touch wins. Absent on records created before attribution existed. */
  campaignId?: string | null;
  attribution?: Attribution | null;
  /** Every stage the lead has been in, for conversion reporting. */
  reachedStages?: LeadStage[];
  firstContactAt?: Iso | null;
  /** Audience group, confirmed by staff. */
  niche?: NicheId | null;
  nicheSetBy?: string | null;
  nicheSetAt?: Iso | null;
  propertyIds: string[];
  primaryPropertyId: string | null;
  agencyId: string | null;
  assignedAgentId: string | null;
  score: number;
  scoreBand: 'HOT' | 'WARM' | 'COLD';
  lostReason: LostReason | null;
  escalated: boolean;
  lastActivityAt: Iso;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface LeadAssignment {
  id: string;
  leadId: string;
  fromAgentId: string | null;
  toAgentId: string | null;
  agencyId: string | null;
  reason: string;
  actorUid: string;
  at: Iso;
}

export interface CrmActivity {
  id: string;
  leadId: string;
  type: ActivityType;
  summary: string;
  body: string | null;
  actorUid: string;
  agencyId: string | null;
  /** Customer-visible activities appear in the customer's communication history. */
  customerVisible: boolean;
  at: Iso;
}

export interface CrmTask {
  id: string;
  leadId: string | null;
  agencyId: string | null;
  assigneeAgentId: string;
  type: TaskType;
  title: string;
  notes: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  dueAt: Iso;
  reminderAt: Iso | null;
  completedAt: Iso | null;
  sourceKey: string | null; // automation idempotency key that created it
  createdBy: string;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface Viewing {
  id: string;
  propertyId: string;
  leadId: string;
  agentId: string;
  agencyId: string | null;
  customerUid: string | null;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  startsAt: Iso;
  endsAt: Iso;
  status: ViewingStatus;
  outcome: 'INTERESTED' | 'NOT_INTERESTED' | 'NEEDS_FOLLOW_UP' | null;
  outcomeNotes: string | null;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface Payment {
  paymentId: string;
  idempotencyKey: string;
  customerUid: string;
  purpose: PaymentPurpose;
  propertyId: string;
  viewingId: string | null;
  agencyId: string | null;
  agentId: string | null;
  amountMinor: number;
  currency: 'KES';
  msisdn: string;
  status: PaymentStatus;
  provider: 'DARAJA';
  providerEnv: 'sandbox' | 'production';
  merchantRequestId: string | null;
  checkoutRequestId: string | null;
  mpesaReceiptNumber: string | null;
  failureReason: string | null;
  initiatedAt: Iso;
  completedAt: Iso | null;
  updatedAt: Iso;
}

/** Immutable append-only financial event. */
export interface PaymentEvent {
  id: string;
  paymentId: string;
  type: 'CREATED' | 'STK_REQUESTED' | 'STK_REQUEST_FAILED' | 'CALLBACK_RECEIVED' | 'CALLBACK_DUPLICATE' | 'STATUS_CHANGED' | 'QUERY_RESULT' | 'MANUAL_RECONCILIATION';
  from: PaymentStatus | null;
  to: PaymentStatus | null;
  /** Raw provider payload retained for audit (admin-only access). */
  payload: unknown;
  actorUid: string;
  at: Iso;
}

export interface Notification {
  id: string;
  recipientUid: string;
  channel: NotificationChannel;
  template: string;
  title: string;
  body: string;
  link: string | null;
  /** Delivery reflects provider evidence: SUBMITTED ≠ DELIVERED. */
  status: 'QUEUED' | 'SUBMITTED' | 'DELIVERED' | 'READ' | 'FAILED' | 'SKIPPED';
  statusReason: string | null;
  providerMessageId: string | null;
  idempotencyKey: string;
  attempts: number;
  readAt: Iso | null;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface Favourite {
  id: string; // `${uid}_${propertyId}`
  uid: string;
  propertyId: string;
  createdAt: Iso;
}

export interface SavedSearch {
  id: string;
  uid: string;
  name: string;
  query: Record<string, unknown>;
  alertsEnabled: boolean;
  /** Listings published after this have not been alerted yet. */
  lastAlertAt: Iso;
  createdAt: Iso;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorRoles: Role[];
  action: string;
  resource: { kind: string; id: string };
  agencyId: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  at: Iso;
}

export interface CmsDocument {
  id: string;
  type: CmsDocumentType;
  slug: string;
  title: string;
  status: CmsStatus;
  /** Working draft revision. */
  draftRevisionId: string;
  /** Revision currently live on the public site (null if never published). */
  publishedRevisionId: string | null;
  scheduledFor: Iso | null;
  authorUid: string;
  reviewerUid: string | null;
  publisherUid: string | null;
  reviewNote: string | null;
  createdAt: Iso;
  updatedAt: Iso;
  publishedAt: Iso | null;
}

export interface CmsRevision {
  id: string;
  documentId: string;
  number: number;
  title: string;
  excerpt: string | null;
  coverAssetId: string | null;
  blocks: CmsBlock[];
  seo: CmsSeo;
  authorUid: string;
  createdAt: Iso;
}

export interface CmsRedirect {
  id: string;
  fromPath: string;
  toPath: string;
  permanent: boolean;
  createdBy: string;
  createdAt: Iso;
}

export interface MediaAsset {
  id: string;
  url: string;
  storagePath: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  alt: string;
  credit: string | null;
  rightsAttested: boolean;
  uploadedBy: string;
  createdAt: Iso;
  record?: AssetRecord;
}

/** A period when an agent takes no viewings. */
export interface AgentTimeOff {
  id: string;
  agentId: string;
  agencyId: string | null;
  startsAt: Iso;
  endsAt: Iso;
  reason: string | null;
  createdBy: string;
  createdAt: Iso;
}

export interface SupportReply { id: string; from: 'CUSTOMER' | 'STAFF'; authorUid: string; body: string; at: Iso; emailStatus: 'SUBMITTED' | 'SKIPPED' | 'FAILED' | null }

export interface SupportTicket {
  id: string;
  uid: string | null;
  email: string;
  subject: string;
  message: string;
  category: 'ACCOUNT' | 'LISTING' | 'PAYMENT' | 'PRIVACY' | 'FRAUD_REPORT' | 'OTHER';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  assigneeUid: string | null;
  replies?: SupportReply[];
  createdAt: Iso;
  updatedAt: Iso;
}

export interface AutomationExecution {
  id: string; // executionKey(ruleId, eventId, actionIndex)
  ruleId: string;
  eventId: string;
  actionIndex: number;
  /** What set it off (missing on older records). */
  trigger?: string;
  subject?: { kind: string; id: string };
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
  attempts: number;
  lastError: string | null;
  nextAttemptAt: Iso | null;
  createdAt: Iso;
  updatedAt: Iso;
}

export interface AnalyticsEvent {
  id: string;
  name: 'property_view' | 'search' | 'enquiry_submitted' | 'viewing_requested' | 'favourite_added' | 'lead_converted';
  propertyId: string | null;
  agencyId: string | null;
  agentId: string | null;
  sessionId: string | null;
  at: Iso;
}
