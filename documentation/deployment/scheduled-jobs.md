# Scheduled jobs

All ten jobs, checked on 2026-12-29. The definitions live in `packages/domain/src/jobs.ts` and the runner in `apps/web/src/server/services/jobs.ts`.

**Current state: none of them is scheduled, because nothing is deployed.** They have run only in automated tests and by hand on a local test server.

## The same for every job
| | |
|---|---|
| Trigger | `POST /api/cron/{job}` from an outside scheduler (Cloud Scheduler or Vercel Cron), or **Run now** in `/admin/jobs` |
| Schedule | Every 5 minutes: `*/5 * * * *` |
| Timezone | `Africa/Nairobi`. The schedule is the same in any timezone; days inside a job (campaign endings, daily limits) are Nairobi days |
| Time limit | The host's request limit. Set it to at least 60 seconds |
| Authentication | `Authorization: Bearer $CRON_SECRET`, compared in constant time. With no secret set, every call is refused (401). By hand: `crm:configure` permission (see the permissions matrix), audited |
| Runs in | The web server process |
| Two at once | Refused. A run holds a lease that ends when it finishes, or after 10 minutes if the server crashed |
| Retry | A failed run answers HTTP 500, so the scheduler may retry; the next run in 5 minutes tries again anyway |
| Monitoring | `/admin/jobs` shows each job as working, failing, late (no success for 30 minutes) or never run, with recent runs. `GET /api/health` gives the counts for an outside monitor |
| Alerts | Platform and super admins, in the app and by email once an email provider is connected. One alert per incident; the next success clears it |
| Records | Runs that did something, failed or were started by hand are kept for 30 days |

The outbox job watches the other nine. **If the scheduler stops completely, no job can raise an alert**, so an outside monitor must watch `/api/health`.

## Each job
| Job | Name | Purpose | Repeat protection | When it fails | Test evidence |
|---|---|---|---|---|---|
| `outbox` | Event outbox | Runs automation for events that were not finished the first time, checks that the other jobs are running, and removes the words of old AI requests. | One record per rule, event and action; finished actions are never repeated. | Events stay queued and are tried again on the next run. | `workflows.test.ts`, `department.test.ts` (paused events wait, then run) |
| `lead-escalation` | Unanswered leads | Flags leads nobody has handled in time, reminds the agent and tells the agency. | A lead is flagged once until it is handled. | Leads that were not flagged are picked up on the next run. | `workflows.test.ts`, `department.test.ts` (reminder and task) |
| `viewing-reminders` | Viewing reminders | Reminds the customer and agent before a confirmed viewing. | One reminder per viewing time. | Viewings without a reminder are picked up on the next run. | `workflows.test.ts` (one reminder only) |
| `payment-sweep` | Payment check | Asks M-Pesa about payments that have waited too long. | Only pending payments change, through fixed status steps. | The payment stays pending and is checked again. | `workflows.test.ts` with a fake M-Pesa gateway |
| `cms-scheduled` | Scheduled pages | Publishes pages and articles at their planned time. | Status is re-checked inside the publishing transaction. | The page stays scheduled and is tried again. | `workflows.test.ts` Test C |
| `sourcing-follow-ups` | Owner follow-ups | Reminds sourcing officers about follow-ups that are due. | One reminder per follow-up date. | Follow-ups without a reminder are picked up on the next run. | `growth.test.ts` |
| `marketing-posts` | Social posts | Publishes due posts where an account is connected; otherwise reminds the person responsible. | A post is claimed before it is sent. If the result is unclear it is never sent again automatically. | Rejected posts are tried 3 times, then marked failed and reported. | `department.test.ts` (publish once, 3 tries, unclear result, crash) with a fake platform |
| `marketing-emails` | Marketing emails | Sends the next batch of approved emails to people who opted in. | One delivery record per person and email, also used as the provider’s idempotency key. | The batch resumes from the last person handled. | `growth.test.ts` with a fake provider |
| `marketing-campaigns` | Campaign endings | Completes campaigns after their end date, which starts the results report. | Only active or paused campaigns are completed, once. | The campaign stays open and is picked up on the next run. | `department.test.ts` (ends after the last Nairobi day, once) |
| `search-alerts` | Search alerts | Tells people about new homes that match a saved search. | Each search remembers when it was last checked. | The search is checked again on the next run. | `growth.test.ts` |

Every job is also run against an empty system, and the lease, failure alert, late alert and record clean-up are tested, in `department.test.ts`.

## Switching them on (needs approval)
No schedule exists. After a deployment is approved:
1. Put a random `CRON_SECRET` of at least 24 characters in the host's secret store.
2. Create one schedule per job: `POST https://<site>/api/cron/<job>`, `*/5 * * * *`, timezone `Africa/Nairobi`, header `Authorization: Bearer <secret>`.
3. In the scheduler, allow one or two retries on HTTP 500 and none on 401.
4. Run each job by hand once in `/admin/jobs` and check that it shows as working.
5. Point an outside monitor at `/api/health`.
