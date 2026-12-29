/** Domain events drive notifications, automation, cache revalidation and analytics. */
export const DOMAIN_EVENT_TYPES = [
  'enquiry.created',
  'lead.created',
  'lead.updated',
  'lead.assigned',
  'lead.stage_changed',
  'lead.escalated',
  'viewing.requested',
  'viewing.confirmed',
  'viewing.cancelled',
  'viewing.completed',
  'viewing.reminder_due',
  'payment.initiated',
  'payment.confirmed',
  'payment.failed',
  'payment.reconciliation_required',
  'property.submitted',
  'property.approved',
  'property.rejected',
  'property.status_changed',
  'cms.published',
  'cms.unpublished',
  'user.registered',
  'task.overdue',
  'sourcing.received',
  'sourcing.assigned',
  'sourcing.follow_up_due',
  'sourcing.submitted',
  'sourcing.decided',
  'marketing.post_due',
  'marketing.review_requested',
  'search.alert',
  'support.replied',
] as const;
export type DomainEventType = (typeof DOMAIN_EVENT_TYPES)[number];

export interface DomainEvent<T = Record<string, unknown>> {
  id: string;
  type: DomainEventType;
  occurredAt: string;
  actorUid: string;
  /** Primary entity the event is about, e.g. { kind: 'lead', id }. */
  subject: { kind: string; id: string };
  data: T;
}
