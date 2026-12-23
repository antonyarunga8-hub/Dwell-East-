import type { TransitionMap } from './state-machine';
import type { Role } from './roles';

export const PROPERTY_STATUSES = ['DRAFT', 'PENDING_REVIEW', 'AVAILABLE', 'RESERVED', 'RENTED', 'SOLD', 'UNAVAILABLE', 'REJECTED', 'ARCHIVED'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const LISTING_TYPES = ['RENT', 'SALE'] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

export const PROPERTY_TYPES = ['APARTMENT', 'HOUSE', 'TOWNHOUSE', 'VILLA', 'BEDSITTER', 'STUDIO', 'MAISONETTE', 'BUNGALOW', 'LAND', 'COMMERCIAL', 'OFFICE'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const FURNISHING = ['FURNISHED', 'SEMI_FURNISHED', 'UNFURNISHED'] as const;
export type Furnishing = (typeof FURNISHING)[number];

export const AMENITIES = [
  'PARKING', 'BACKUP_GENERATOR', 'BOREHOLE', 'SWIMMING_POOL', 'GYM', 'LIFT', 'CCTV', 'SECURITY_24H', 'GARDEN', 'BALCONY',
  'SERVANT_QUARTERS', 'PET_FRIENDLY', 'INTERNET_READY', 'SOLAR_WATER', 'CHILDRENS_PLAY_AREA', 'GATED_COMMUNITY', 'DSQ', 'ROOFTOP_TERRACE',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const AMENITY_LABELS: Record<Amenity, string> = {
  PARKING: 'Parking', BACKUP_GENERATOR: 'Backup generator', BOREHOLE: 'Borehole', SWIMMING_POOL: 'Swimming pool', GYM: 'Gym',
  LIFT: 'Lift', CCTV: 'CCTV', SECURITY_24H: '24-hour security', GARDEN: 'Garden', BALCONY: 'Balcony', SERVANT_QUARTERS: "Servants' quarters",
  PET_FRIENDLY: 'Pet friendly', INTERNET_READY: 'Fibre internet ready', SOLAR_WATER: 'Solar water heating', CHILDRENS_PLAY_AREA: "Children's play area",
  GATED_COMMUNITY: 'Gated community', DSQ: 'DSQ', ROOFTOP_TERRACE: 'Rooftop terrace',
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  APARTMENT: 'Apartment', HOUSE: 'House', TOWNHOUSE: 'Townhouse', VILLA: 'Villa', BEDSITTER: 'Bedsitter', STUDIO: 'Studio',
  MAISONETTE: 'Maisonette', BUNGALOW: 'Bungalow', LAND: 'Land', COMMERCIAL: 'Commercial', OFFICE: 'Office',
};

export const PROPERTY_TRANSITIONS: TransitionMap<PropertyStatus> = {
  DRAFT: ['PENDING_REVIEW', 'ARCHIVED'],
  PENDING_REVIEW: ['AVAILABLE', 'REJECTED', 'DRAFT'],
  REJECTED: ['DRAFT', 'ARCHIVED'],
  AVAILABLE: ['RESERVED', 'RENTED', 'SOLD', 'UNAVAILABLE', 'ARCHIVED'],
  RESERVED: ['AVAILABLE', 'RENTED', 'SOLD', 'UNAVAILABLE'],
  UNAVAILABLE: ['AVAILABLE', 'ARCHIVED'],
  RENTED: ['AVAILABLE', 'ARCHIVED'],
  SOLD: ['ARCHIVED'],
  ARCHIVED: [],
};

/**
 * Who may perform which transition. Moderation decisions (approve/reject) are reserved for platform staff, so an agent can
 * never publish or bypass review. Completion states require an already-approved listing (enforced by the transition map).
 */
const MODERATION_ROLES: Role[] = ['PLATFORM_ADMIN', 'SUPER_ADMIN'];
const OWNER_ROLES: Role[] = ['AGENT', 'AGENCY_ADMIN', 'PLATFORM_ADMIN', 'SUPER_ADMIN'];

export function rolesAllowedForPropertyTransition(from: PropertyStatus, to: PropertyStatus): Role[] {
  if (from === 'PENDING_REVIEW' && (to === 'AVAILABLE' || to === 'REJECTED')) return MODERATION_ROLES;
  return OWNER_ROLES;
}

/** Only these statuses are publicly discoverable in search. */
export const PUBLIC_SEARCH_STATUSES: readonly PropertyStatus[] = ['AVAILABLE'];
/** These statuses have a reachable public page (shown as no longer available) to avoid broken inbound links. */
export const PUBLIC_PAGE_STATUSES: readonly PropertyStatus[] = ['AVAILABLE', 'RESERVED', 'RENTED', 'SOLD', 'UNAVAILABLE'];

export function isPubliclySearchable(status: PropertyStatus): boolean {
  return PUBLIC_SEARCH_STATUSES.includes(status);
}
export function hasPublicPage(status: PropertyStatus): boolean {
  return PUBLIC_PAGE_STATUSES.includes(status);
}
/** Whether search engines should index the page. Completed/unavailable listings are noindex. */
export function isIndexable(status: PropertyStatus): boolean {
  return status === 'AVAILABLE';
}

export const VERIFICATION_STATUSES = ['UNVERIFIED', 'EVIDENCE_SUBMITTED', 'VERIFIED', 'VERIFICATION_FAILED'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
