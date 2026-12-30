/** Scheduled jobs: what each does and what is expected of it. The scheduler itself lives outside the app. */
export interface JobDefinition { name: string; purpose: string; everyMinutes: number; idempotency: string; onFailure: string }
/** The same for every job, so it is said once. */
export const JOB_ENGINE = {
  schedule: '*/5 * * * *', timeZone: 'Africa/Nairobi',
  signIn: 'The scheduler sends a secret (CRON_SECRET). Without the right one, every call is refused.',
  byHand: 'Only people who can configure the CRM. Each run by hand is recorded.',
  timeout: 'A run must finish within the host’s request limit. If the server stops, another run may start after 10 minutes.',
  alerts: 'Platform administrators, in the app, and by email once an email provider is connected. One alert until the job works again.',
} as const;
export const JOB_DEFINITIONS = {
  outbox: { name: 'Event outbox', purpose: 'Runs automation for events that were not finished the first time, and checks that the other jobs are running.', everyMinutes: 5, idempotency: 'One record per rule, event and action; finished actions are never repeated.', onFailure: 'Events stay queued and are tried again on the next run.' },
  'lead-escalation': { name: 'Unanswered leads', purpose: 'Flags leads nobody has handled in time, reminds the agent and tells the agency.', everyMinutes: 5, idempotency: 'A lead is flagged once until it is handled.', onFailure: 'Leads that were not flagged are picked up on the next run.' },
  'viewing-reminders': { name: 'Viewing reminders', purpose: 'Reminds the customer and agent before a confirmed viewing.', everyMinutes: 5, idempotency: 'One reminder per viewing time.', onFailure: 'Viewings without a reminder are picked up on the next run.' },
  'payment-sweep': { name: 'Payment check', purpose: 'Asks M-Pesa about payments that have waited too long.', everyMinutes: 5, idempotency: 'Only pending payments change, through fixed status steps.', onFailure: 'The payment stays pending and is checked again.' },
  'cms-scheduled': { name: 'Scheduled pages', purpose: 'Publishes pages and articles at their planned time.', everyMinutes: 5, idempotency: 'Status is re-checked inside the publishing transaction.', onFailure: 'The page stays scheduled and is tried again.' },
  'sourcing-follow-ups': { name: 'Owner follow-ups', purpose: 'Reminds sourcing officers about follow-ups that are due.', everyMinutes: 5, idempotency: 'One reminder per follow-up date.', onFailure: 'Follow-ups without a reminder are picked up on the next run.' },
  'marketing-posts': { name: 'Social posts', purpose: 'Publishes due posts where an account is connected; otherwise reminds the person responsible.', everyMinutes: 5, idempotency: 'A post is claimed before it is sent. If the result is unclear it is never sent again automatically.', onFailure: 'Rejected posts are tried 3 times, then marked failed and reported.' },
  'marketing-emails': { name: 'Marketing emails', purpose: 'Sends the next batch of approved emails to people who opted in.', everyMinutes: 5, idempotency: 'One delivery record per person and email, also used as the provider’s idempotency key.', onFailure: 'The batch resumes from the last person handled.' },
  'marketing-campaigns': { name: 'Campaign endings', purpose: 'Completes campaigns after their end date, which starts the results report.', everyMinutes: 5, idempotency: 'Only active or paused campaigns are completed, once.', onFailure: 'The campaign stays open and is picked up on the next run.' },
  'search-alerts': { name: 'Search alerts', purpose: 'Tells people about new homes that match a saved search.', everyMinutes: 5, idempotency: 'Each search remembers when it was last checked.', onFailure: 'The search is checked again on the next run.' },
} as const satisfies Record<string, JobDefinition>;
export type JobName = keyof typeof JOB_DEFINITIONS;
export const JOB_NAMES = Object.keys(JOB_DEFINITIONS) as JobName[];
export const isJobName = (s: string): s is JobName => Object.hasOwn(JOB_DEFINITIONS, s);

export interface JobState {
  id: JobName;
  firstSeenAt: string;
  /** A second run is refused until this time or until the first finishes. */
  leaseUntil: string | null;
  lastStartedAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastError: string | null;
  lastProcessed: number | null;
  consecutiveFailures: number;
  /** Set when an alert went out, cleared on the next success. */
  alertedAt: string | null;
}
/** Stored for runs that did something, failed, or were started by hand. Quiet runs only update the state. */
export interface JobRun { id: string; job: JobName; trigger: 'SCHEDULE' | 'MANUAL'; startedBy: string; startedAt: string; finishedAt: string; ok: boolean; processed: number; error: string | null }
export type JobHealth = 'HEALTHY' | 'FAILING' | 'LATE' | 'NEVER_RUN';
/** Late after six missed runs, so one slow run raises nothing. */
export function jobHealth(id: JobName, s: JobState | null, now: Date): JobHealth {
  if (s?.consecutiveFailures) return 'FAILING';
  if (!s?.lastSuccessAt) return 'NEVER_RUN';
  return now.getTime() - new Date(s.lastSuccessAt).getTime() > JOB_DEFINITIONS[id].everyMinutes * 6 * 60_000 ? 'LATE' : 'HEALTHY';
}
