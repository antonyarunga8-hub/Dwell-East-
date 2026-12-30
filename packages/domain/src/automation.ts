import type { DomainEvent, DomainEventType } from './events';
import type { MarketingResponsibility } from './marketing-department';

/**
 * Automation rules: trigger (event type) + conditions (on event data) + actions. Rules are stored in `automation_rules`
 * and configured by admins. Execution is idempotent per (ruleId, eventId) — see the automation service.
 */
export type ConditionOperator = 'eq' | 'neq' | 'in' | 'gt' | 'lt' | 'exists';

export interface AutomationCondition {
  field: string; // dot path into event.data
  op: ConditionOperator;
  value?: unknown;
}

export type AutomationAction =
  | { type: 'notify'; recipient: 'assigned_agent' | 'customer' | 'agency_admins' | 'platform_admins' | 'sourcing_managers' | 'marketing_managers' | 'subject_user'; template: string; channels: NotificationChannel[] }
  | { type: 'create_task'; taskType: string; title: string; dueInMinutes: number; priority: string }
  /** A task for the marketing team, made once per rule and subject. `{name}` in the title is the property or campaign. */
  | { type: 'create_marketing_task'; responsibility: MarketingResponsibility; title: string; dueInMinutes: number; priority: 'LOW' | 'MEDIUM' | 'HIGH' }
  | { type: 'create_landing_page' }
  | { type: 'save_campaign_report' }
  | { type: 'escalate_lead' }
  | { type: 'schedule_event'; eventType: DomainEventType; delayMinutes: number };

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: DomainEventType;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  /** Max delivery attempts per action before it is marked failed. */
  maxAttempts: number;
}

function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), obj);
}

export function conditionMatches(c: AutomationCondition, data: unknown): boolean {
  const v = getPath(data, c.field);
  switch (c.op) {
    case 'eq': return v === c.value;
    case 'neq': return v !== c.value;
    case 'in': return Array.isArray(c.value) && c.value.includes(v);
    case 'gt': return typeof v === 'number' && typeof c.value === 'number' && v > c.value;
    case 'lt': return typeof v === 'number' && typeof c.value === 'number' && v < c.value;
    case 'exists': return v !== undefined && v !== null;
  }
}

export function rulesForEvent(rules: AutomationRule[], event: DomainEvent): AutomationRule[] {
  return rules.filter((r) => r.enabled && r.trigger === event.type && r.conditions.every((c) => conditionMatches(c, event.data)));
}

/** Deterministic idempotency key for one action of one rule for one event. Retries reuse it. */
export function executionKey(ruleId: string, eventId: string, actionIndex: number): string {
  return `${ruleId}:${eventId}:${actionIndex}`;
}

/** Built-in default rules (seeded; admins can disable or edit). */
export const DEFAULT_AUTOMATION_RULES: AutomationRule[] = [
  {
    id: 'rule_notify_agent_new_lead', name: 'Notify agent when a lead is assigned', enabled: true, trigger: 'lead.assigned', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'assigned_agent', template: 'lead_assigned', channels: ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] }],
  },
  {
    id: 'rule_first_contact_task', name: 'Create first-contact task for new leads', enabled: true, trigger: 'lead.assigned', conditions: [], maxAttempts: 3,
    actions: [{ type: 'create_task', taskType: 'FOLLOW_UP_CALL', title: 'Make first contact', dueInMinutes: 120, priority: 'HIGH' }],
  },
  {
    id: 'rule_viewing_requested', name: 'Notify agent of viewing requests', enabled: true, trigger: 'viewing.requested', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'assigned_agent', template: 'viewing_requested', channels: ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] }],
  },
  {
    id: 'rule_viewing_confirmed', name: 'Confirm viewing with customer and schedule reminder', enabled: true, trigger: 'viewing.confirmed', conditions: [], maxAttempts: 3,
    actions: [
      { type: 'notify', recipient: 'customer', template: 'viewing_confirmed', channels: ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] },
      { type: 'create_task', taskType: 'VIEWING_PREPARATION', title: 'Prepare for viewing', dueInMinutes: 60, priority: 'MEDIUM' },
    ],
  },
  {
    id: 'rule_viewing_reminder', name: 'Viewing reminder', enabled: true, trigger: 'viewing.reminder_due', conditions: [], maxAttempts: 3,
    actions: [
      { type: 'notify', recipient: 'customer', template: 'viewing_reminder', channels: ['IN_APP', 'WHATSAPP', 'PUSH'] },
      { type: 'notify', recipient: 'assigned_agent', template: 'viewing_reminder', channels: ['IN_APP', 'PUSH'] },
    ],
  },
  {
    id: 'rule_viewing_completed_follow_up', name: 'Follow up after a completed viewing', enabled: true, trigger: 'viewing.completed', conditions: [], maxAttempts: 3,
    actions: [{ type: 'create_task', taskType: 'FOLLOW_UP_CALL', title: 'Follow up after viewing', dueInMinutes: 24 * 60, priority: 'HIGH' }],
  },
  {
    id: 'rule_lead_escalated', name: 'Alert agency admins about unhandled leads', enabled: true, trigger: 'lead.escalated', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'agency_admins', template: 'lead_escalated', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_payment_initiated', name: 'Payment initiated notice', enabled: true, trigger: 'payment.initiated', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'customer', template: 'payment_initiated', channels: ['IN_APP'] }],
  },
  {
    id: 'rule_payment_confirmed', name: 'Payment confirmation', enabled: true, trigger: 'payment.confirmed', conditions: [], maxAttempts: 5,
    actions: [
      { type: 'notify', recipient: 'customer', template: 'payment_confirmed', channels: ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] },
      { type: 'notify', recipient: 'assigned_agent', template: 'payment_confirmed', channels: ['IN_APP', 'EMAIL'] },
    ],
  },
  {
    id: 'rule_payment_reconciliation', name: 'Flag payments needing reconciliation', enabled: true, trigger: 'payment.reconciliation_required', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'platform_admins', template: 'payment_reconciliation_required', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_listing_approved', name: 'Listing approved', enabled: true, trigger: 'property.approved', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'assigned_agent', template: 'listing_approved', channels: ['IN_APP', 'EMAIL', 'WHATSAPP'] }],
  },
  {
    id: 'rule_listing_rejected', name: 'Listing rejected', enabled: true, trigger: 'property.rejected', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'assigned_agent', template: 'listing_rejected', channels: ['IN_APP', 'EMAIL', 'WHATSAPP'] }],
  },
  {
    id: 'rule_sourcing_received', name: 'New owner enquiry', enabled: true, trigger: 'sourcing.received', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'sourcing_managers', template: 'sourcing_received', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_sourcing_assigned', name: 'Property opportunity assigned', enabled: true, trigger: 'sourcing.assigned', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'sourcing_assigned', channels: ['IN_APP', 'EMAIL', 'PUSH'] }],
  },
  {
    id: 'rule_sourcing_follow_up', name: 'Sourcing follow-up due', enabled: true, trigger: 'sourcing.follow_up_due', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'sourcing_follow_up_due', channels: ['IN_APP', 'PUSH'] }],
  },
  {
    id: 'rule_sourcing_submitted', name: 'Property opportunity needs a decision', enabled: true, trigger: 'sourcing.submitted', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'sourcing_managers', template: 'sourcing_submitted', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_sourcing_decided', name: 'Property opportunity decided', enabled: true, trigger: 'sourcing.decided', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'sourcing_decided', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_marketing_review', name: 'Marketing work needs approval', enabled: true, trigger: 'marketing.review_requested', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'marketing_managers', template: 'marketing_review_requested', channels: ['IN_APP', 'EMAIL'] }],
  },
  {
    id: 'rule_marketing_post_due', name: 'Social post due for publishing', enabled: true, trigger: 'marketing.post_due', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'marketing_post_due', channels: ['IN_APP', 'PUSH'] }],
  },
  {
    id: 'rule_search_alert', name: 'New homes for a saved search', enabled: true, trigger: 'search.alert', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'search_alert', channels: ['IN_APP', 'EMAIL', 'PUSH'] }],
  },
  {
    id: 'rule_support_replied', name: 'Support replied', enabled: true, trigger: 'support.replied', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'support_replied', channels: ['IN_APP', 'PUSH'] }],
  },
  {
    id: 'rule_viewing_request_task', name: 'Answer viewing requests', enabled: true, trigger: 'viewing.requested', conditions: [], maxAttempts: 3,
    actions: [
      { type: 'create_task', taskType: 'FOLLOW_UP_CALL', title: 'Confirm or move the requested viewing', dueInMinutes: 120, priority: 'HIGH' },
      { type: 'notify', recipient: 'customer', template: 'viewing_request_received', channels: ['IN_APP', 'EMAIL'] },
    ],
  },
  {
    id: 'rule_unanswered_lead_reminder', name: 'Remind the agent about an unanswered lead', enabled: true, trigger: 'lead.escalated', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'assigned_agent', template: 'lead_follow_up', channels: ['IN_APP', 'PUSH'] }],
  },
  {
    id: 'rule_property_marketing', name: 'Plan promotion for an approved listing', enabled: true, trigger: 'property.approved', conditions: [], maxAttempts: 3,
    actions: [{ type: 'create_marketing_task', responsibility: 'CAMPAIGN_COORDINATOR', title: 'Decide how to promote “{name}”', dueInMinutes: 24 * 60, priority: 'MEDIUM' }],
  },
  {
    id: 'rule_campaign_landing_page', name: 'Prepare a landing page for a new campaign', enabled: true, trigger: 'marketing.campaign_created', conditions: [{ field: 'wantsLandingPage', op: 'eq', value: true }], maxAttempts: 3,
    actions: [
      { type: 'create_landing_page' },
      { type: 'create_marketing_task', responsibility: 'COPYWRITER', title: 'Write the landing page for “{name}”', dueInMinutes: 2 * 24 * 60, priority: 'MEDIUM' },
    ],
  },
  {
    id: 'rule_marketing_post_approved', name: 'Post approved and scheduled', enabled: true, trigger: 'marketing.post_approved', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'marketing_post_scheduled', channels: ['IN_APP'] }],
  },
  {
    id: 'rule_marketing_post_failed', name: 'A post could not be published', enabled: true, trigger: 'marketing.post_failed', conditions: [], maxAttempts: 3,
    actions: [
      { type: 'notify', recipient: 'subject_user', template: 'marketing_post_failed', channels: ['IN_APP', 'EMAIL', 'PUSH'] },
      { type: 'notify', recipient: 'marketing_managers', template: 'marketing_post_failed', channels: ['IN_APP', 'EMAIL'] },
    ],
  },
  {
    id: 'rule_marketing_task_assigned', name: 'Marketing task assigned', enabled: true, trigger: 'marketing.task_assigned', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'marketing_task_assigned', channels: ['IN_APP', 'PUSH'] }],
  },
  {
    id: 'rule_campaign_completed', name: 'Report on a finished campaign', enabled: true, trigger: 'marketing.campaign_completed', conditions: [], maxAttempts: 3,
    actions: [
      { type: 'save_campaign_report' },
      { type: 'create_marketing_task', responsibility: 'MARKETING_ANALYST', title: 'Review the results of “{name}”', dueInMinutes: 3 * 24 * 60, priority: 'MEDIUM' },
    ],
  },
  {
    id: 'rule_marketing_consent', name: 'Confirm a change to marketing consent', enabled: true, trigger: 'user.marketing_consent_changed', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'subject_user', template: 'marketing_consent_changed', channels: ['IN_APP'] }],
  },
  {
    id: 'rule_job_failed', name: 'A scheduled job failed or stopped', enabled: true, trigger: 'job.failed', conditions: [], maxAttempts: 3,
    actions: [{ type: 'notify', recipient: 'platform_admins', template: 'job_failed', channels: ['IN_APP', 'EMAIL'] }],
  },
];

const RECIPIENTS: Record<Extract<AutomationAction, { type: 'notify' }>['recipient'], string> = {
  assigned_agent: 'the assigned agent', customer: 'the customer', agency_admins: 'agency admins', platform_admins: 'platform admins', sourcing_managers: 'sourcing managers', marketing_managers: 'marketing managers', subject_user: 'the person concerned',
};
export function describeAction(a: AutomationAction): string {
  switch (a.type) {
    case 'notify': return `Notify ${RECIPIENTS[a.recipient]}`;
    case 'create_task': return `Create the CRM task “${a.title}” for the assigned agent`;
    case 'create_marketing_task': return `Create the marketing task “${a.title}”`;
    case 'create_landing_page': return 'Create an empty landing page draft';
    case 'save_campaign_report': return 'Save the campaign’s figures as a report';
    case 'escalate_lead': return 'Flag the lead';
    case 'schedule_event': return `Schedule ${a.eventType}`;
  }
}
/** How every rule runs. The engine is the same for all of them, so this is described once. */
export const AUTOMATION_ENGINE = {
  mode: 'Automatic, straight after the event is saved',
  permission: 'Runs as the system. Only people who can configure the CRM may change, pause or retry a rule.',
  idempotencyKey: 'Rule, event and step. A finished step never runs twice.',
  retry: 'Tried again by the outbox job until the attempts run out.',
  timeout: 'Each provider call has its own limit. The whole job must finish within its host’s request limit.',
  onFailure: 'The error is stored with the step. After the last attempt it is marked failed and an administrator can try again.',
  record: 'One entry per step in the run log. Changes to a rule are kept in the audit log.',
} as const;
