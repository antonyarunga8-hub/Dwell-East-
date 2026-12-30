# REST API reference (v1)

Base: `/api/v1`. JSON envelope `{ ok: true, data }` or `{ ok: false, error: { code, message, fields? } }`. Auth: `Authorization: Bearer <Firebase ID token>`.
Error codes → HTTP: VALIDATION_FAILED 400, UNAUTHENTICATED 401, FORBIDDEN 403, NOT_FOUND 404 (also used when a caller lacks access to a private record, so existence is not revealed), CONFLICT / INVALID_TRANSITION 409, RATE_LIMITED 429, INTEGRATION_UNAVAILABLE 503.
Request schemas: `packages/validation/src/index.ts`. Response types: `packages/contracts/src/index.ts`. Typed client: `packages/api-client`.

| Path | Methods |
|---|---|
| `/api/cron/[job]` | POST |
| `/api/dev/placeholder.svg` | GET |
| `/api/dev/seed` | POST |
| `/api/health` | GET |
| `/api/v1/admin/agencies` | GET POST |
| `/api/v1/admin/agents` | GET POST |
| `/api/v1/admin/audit` | GET |
| `/api/v1/admin/automation/[id]` | PUT |
| `/api/v1/admin/automation/pause` | POST |
| `/api/v1/admin/automation/runs` | GET POST |
| `/api/v1/admin/automation` | GET |
| `/api/v1/admin/erasure/[uid]` | POST |
| `/api/v1/admin/erasure` | GET |
| `/api/v1/admin/jobs/[job]/run` | POST |
| `/api/v1/admin/jobs` | GET |
| `/api/v1/admin/notifications` | GET |
| `/api/v1/admin/payments/[paymentId]/reconcile` | POST |
| `/api/v1/admin/payments` | GET |
| `/api/v1/admin/properties/[id]/featured` | POST |
| `/api/v1/admin/properties/[id]/moderation` | POST |
| `/api/v1/admin/properties` | GET |
| `/api/v1/admin/reports` | GET |
| `/api/v1/admin/settings/payments` | GET PUT |
| `/api/v1/admin/users` | GET POST |
| `/api/v1/agencies/join` | POST |
| `/api/v1/agencies/members` | GET POST |
| `/api/v1/agencies` | POST |
| `/api/v1/agent/listings` | GET |
| `/api/v1/agent/profile` | GET PUT POST |
| `/api/v1/agent/time-off/[id]` | DELETE |
| `/api/v1/agent/time-off` | GET POST |
| `/api/v1/agents/[id]/active` | POST |
| `/api/v1/cms/documents/[id]/preview` | POST |
| `/api/v1/cms/documents/[id]/revisions` | GET |
| `/api/v1/cms/documents/[id]/workflow` | POST |
| `/api/v1/cms/documents/[id]` | GET PUT |
| `/api/v1/cms/documents` | GET POST |
| `/api/v1/cms/redirects/[id]` | DELETE |
| `/api/v1/cms/redirects` | GET POST |
| `/api/v1/crm/commissions/[id]/actions` | POST |
| `/api/v1/crm/commissions` | GET POST |
| `/api/v1/crm/dashboard` | GET |
| `/api/v1/crm/leads/[id]/niche` | PUT |
| `/api/v1/crm/leads/[id]/activities` | POST |
| `/api/v1/crm/leads/[id]/assign` | POST |
| `/api/v1/crm/leads/[id]/stage` | POST |
| `/api/v1/crm/leads/[id]` | GET |
| `/api/v1/crm/leads` | GET POST |
| `/api/v1/crm/performance` | GET |
| `/api/v1/crm/tasks/[id]` | PATCH |
| `/api/v1/crm/tasks` | GET POST |
| `/api/v1/enquiries` | POST |
| `/api/v1/marketing/ai/runs/[id]/use` | POST |
| `/api/v1/marketing/ai/runs` | GET POST |
| `/api/v1/marketing/ai/test` | POST |
| `/api/v1/marketing/ai` | GET PUT |
| `/api/v1/marketing/assets/[id]/approve` | POST |
| `/api/v1/marketing/assets/[id]` | PUT |
| `/api/v1/marketing/assets` | GET |
| `/api/v1/marketing/brand` | GET PUT |
| `/api/v1/marketing/comments` | GET POST |
| `/api/v1/marketing/listings` | GET POST |
| `/api/v1/marketing/niches/[id]/evidence` | POST |
| `/api/v1/marketing/niches/[id]/own-evidence` | POST |
| `/api/v1/marketing/niches/[id]/statements/[statementId]` | DELETE |
| `/api/v1/marketing/niches/[id]/statements` | POST |
| `/api/v1/marketing/niches/[id]` | GET PUT |
| `/api/v1/marketing/niches` | GET |
| `/api/v1/marketing/plan` | GET POST |
| `/api/v1/marketing/posts/[id]/repeat` | POST |
| `/api/v1/marketing/posts/[id]/revisions` | GET |
| `/api/v1/marketing/activity` | GET |
| `/api/v1/marketing/campaigns/[id]/actions` | POST |
| `/api/v1/marketing/campaigns/[id]/pipeline` | GET POST |
| `/api/v1/marketing/campaigns/[id]/spend` | POST |
| `/api/v1/marketing/campaigns/[id]` | GET PUT |
| `/api/v1/marketing/campaigns` | GET POST |
| `/api/v1/marketing/connections/[id]/test` | POST |
| `/api/v1/marketing/connections` | GET |
| `/api/v1/marketing/emails/[id]/actions` | POST |
| `/api/v1/marketing/emails/[id]` | PUT |
| `/api/v1/marketing/emails` | POST |
| `/api/v1/marketing/insights` | GET |
| `/api/v1/marketing/overview` | GET |
| `/api/v1/marketing/posts/[id]/actions` | POST |
| `/api/v1/marketing/posts/[id]/attempts` | GET |
| `/api/v1/marketing/posts/[id]` | PUT |
| `/api/v1/marketing/posts` | GET POST |
| `/api/v1/marketing/report` | GET |
| `/api/v1/marketing/responsibilities/[id]` | PUT |
| `/api/v1/marketing/responsibilities` | GET |
| `/api/v1/marketing/tasks/[id]` | PUT |
| `/api/v1/marketing/tasks` | GET POST |
| `/api/v1/marketing/team` | GET |
| `/api/v1/marketing/unsubscribe` | POST |
| `/api/v1/me/deletion-request` | POST |
| `/api/v1/me/enquiries/[id]` | GET |
| `/api/v1/me/enquiries` | GET |
| `/api/v1/me/favourites` | GET POST DELETE |
| `/api/v1/me/notifications` | GET POST |
| `/api/v1/me/payments` | GET |
| `/api/v1/me/push-tokens` | POST |
| `/api/v1/me/registration` | POST |
| `/api/v1/me/saved-searches/[id]` | PATCH DELETE |
| `/api/v1/me/saved-searches` | GET POST |
| `/api/v1/me/support` | GET |
| `/api/v1/me/viewings` | GET |
| `/api/v1/me` | GET PATCH |
| `/api/v1/media/blob/[...path]` | GET |
| `/api/v1/media/uploads` | POST GET |
| `/api/v1/payments/[paymentId]` | GET |
| `/api/v1/payments/config` | GET |
| `/api/v1/payments/daraja/callback/[token]` | POST |
| `/api/v1/payments/stk-push` | POST |
| `/api/v1/properties/[id]/slots` | GET |
| `/api/v1/properties/[id]/status` | POST |
| `/api/v1/properties/[id]` | GET PATCH |
| `/api/v1/properties` | GET POST |
| `/api/v1/search/suggestions` | GET |
| `/api/v1/sourcing/opportunities/[id]/actions` | POST |
| `/api/v1/sourcing/opportunities/[id]/documents/[documentId]` | GET |
| `/api/v1/sourcing/opportunities/[id]/documents` | POST |
| `/api/v1/sourcing/opportunities/[id]` | GET |
| `/api/v1/sourcing/opportunities` | GET POST |
| `/api/v1/sourcing/owner-enquiries` | POST |
| `/api/v1/sourcing/report` | GET |
| `/api/v1/sourcing/team` | GET |
| `/api/v1/support/[id]/replies` | POST |
| `/api/v1/support/[id]` | PATCH |
| `/api/v1/support` | POST GET |
| `/api/v1/viewings/[id]/actions` | POST |
| `/api/v1/viewings` | POST GET |
| `/api/v1/webhooks/whatsapp` | GET POST |

## Special endpoints
- `POST /api/v1/marketing/ai/runs`: `ai:use`. Ten a minute, a daily limit for each person and a monthly spending limit. The request id makes a repeat harmless: it returns the first answer and is not charged again. Answers 503 when no provider is set.
- `POST /api/v1/payments/daraja/callback/{token}` — Safaricom STK callback. `token` must equal `DARAJA_CALLBACK_TOKEN` (constant-time compare). A wrong token returns 404. Replies `{ResultCode:0}` once processed, or HTTP 500 on a transient failure so Safaricom retries; processing is idempotent either way. Rate-limited per IP; restricting to Safaricom IP ranges at the edge is recommended.
- `GET|POST /api/v1/webhooks/whatsapp` — Meta verification handshake (`WHATSAPP_VERIFY_TOKEN`) and status webhook (HMAC `X-Hub-Signature-256` with `WHATSAPP_APP_SECRET`).
- `POST /api/cron/{outbox|lead-escalation|viewing-reminders|payment-sweep|cms-scheduled|sourcing-follow-ups|marketing-posts|marketing-emails|marketing-campaigns|search-alerts}` — `Authorization: Bearer $CRON_SECRET`; schedule every 5 minutes. A failed run answers 500. See `deployment/scheduled-jobs.md`.
- `GET /api/health` — liveness, store latency, which integrations are configured (booleans only), and how many scheduled jobs are working (`running`), failing, late or never run.
- `POST /api/dev/seed` — development/test only with the memory store; returns 404 elsewhere.
- `GET /api/dev/placeholder.svg` — the labelled image test listings use; same restriction.
