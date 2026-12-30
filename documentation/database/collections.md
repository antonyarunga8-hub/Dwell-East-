# Firestore data model

Conventions:
- Every document has a stable string ID with a prefix (`prp_`, `led_`, `pay_` …) and ISO timestamps written by the server.
- Money is stored as integer minor units (KES cents).
- Clients cannot write any collection (see `firestore.rules`). Every query is bounded (`limit`) and backed by an index in `firestore.indexes.json`.

| Collection | Key fields | Ownership / access | Lifecycle | Retention (proposed — needs legal confirmation) |
|---|---|---|---|---|
| users | uid, email, displayName, phone, roles[], agencyId, agentId, status, notificationPreferences, whatsappOptIn, consents | Self read (client); server for everything else | ACTIVE → SUSPENDED; ACTIVE → DELETION_REQUESTED → DELETED. An administrator reviews each request in Admin → Erasure, which anonymises the records listed in `services/account-erasure.ts` | Life of account + 30 days after deletion request |
| agencies | name, slug, verification, status, routing {strategy, fallback, escalationMinutes} | Agency admins (own), platform admins | PENDING_APPROVAL → ACTIVE → SUSPENDED | Life of agency + 7 years (business records) |
| agency_invitations | agencyId, tokenHash, email, expiresAt, acceptedBy | Agency admin | PENDING → ACCEPTED / REVOKED / EXPIRED | 90 days |
| agents | uid, agencyId, licenceNumber, verification, active, displayName | Self, agency admins, platform | UNVERIFIED → VERIFIED; active flag | As agencies |
| properties | slug, reference, title, listingType, propertyType, price (minor), locationId, status, agentId, agencyId, media[], verification, featured | Public read of public statuses; owner agent / agency / admin manage | PROPERTY_TRANSITIONS (DRAFT … ARCHIVED) | Archived listings kept 2 years |
| property_status_history | propertyId, from, to, actorUid, reason | Owner, admin | append-only | With property |
| verification_records | propertyId, evidence notes, reviewerUid, decision | Platform admin | append-only | 7 years |
| locations | slug, name, county, parentId, kind | Public | managed by admins | — |
| enquiries | propertyId, leadId, name, phone, email, message, consentToContact, source | Customer (own via API), routed agent | immutable | 2 years after lead closed |
| leads | contact, customerUid, propertyIds[], stage, score, scoreBand, ownerAgentId, agencyId, source, escalated, lostReason | Owner agent, agency (agency scope), admin | LEAD_TRANSITIONS | 2 years after CONVERTED/LOST, then anonymise |
| lead_assignments | leadId, from, to, by, reason | Agency, admin | append-only | With lead |
| crm_activities | leadId, type, summary, body, customerVisible, actorUid | Agent/agency; customer sees `customerVisible` only | append-only | With lead |
| crm_tasks | leadId, assigneeUid, title, dueAt, priority, status | Assignee, agency | OPEN → IN_PROGRESS → DONE / CANCELLED | With lead |
| viewing_requests | propertyId, leadId, agentId, customerUid, startsAt, endsAt, status, outcome | Customer (own), agent, agency, admin | VIEWING_TRANSITIONS | 2 years |
| agent_slots | `{agentId}_{startsAt}` → viewingId | Server only | Created/deleted in viewing transactions | Rolling |
| payments | purpose, amountMinor, phone (masked in views), status, checkoutRequestId, mpesaReceiptNumber, resultCode | Customer (own, limited view), payment admins | PAYMENT_TRANSITIONS | **7 years** (financial records) |
| payment_idempotency / payment_checkouts / payment_receipts | unique mappings → paymentId | Server only | immutable | 7 years |
| payment_events | paymentId, type, payload (raw callback), at | Payment admins | append-only, immutable | 7 years |
| notifications | recipientUid, channel, template, status, providerMessageId, error, idempotencyKey | Recipient (in-app), notification monitors | QUEUED → SUBMITTED → DELIVERED/READ, FAILED, SKIPPED | 12 months |
| push_tokens | uid, token, platform | Server only | — | Until sign-out / invalid |
| favourites | `{uid}_{propertyId}` | Self | — | Life of account |
| saved_searches | uid, name, query, alertsEnabled, last check time | Self (via API) | Until deleted | Life of account |
| agent_time_off | agentId, startsAt, endsAt, reason | Agent | Created / deleted | Rolling |
| commissions | `com_{leadId}`: dealValueMinor, rateBps, amountMinor, status, paymentReference | Agent reads own; agency admin, platform admin manage | PENDING → APPROVED → PAID, or VOID | 7 years (financial records) |
| sourcing_opportunities | stage, contact, home details, checks, documents, terms, duplicates, accountability trail | Officer (sourced or assigned), sourcing managers | SOURCING_TRANSITIONS | 2 years after LOST/REJECTED |
| sourcing_activities | opportunityId, type, summary, offerMinor, actorUid | As the opportunity | append-only | With opportunity |
| campaigns | code (unique, used as utm_campaign), objective, channels, budgetMinor, dates, status | Marketing team | CAMPAIGN_TRANSITIONS | Life of business records |
| campaign_spend | campaignId, channel, amountMinor, reference | Marketing team | append-only; corrections are negative entries | 7 years |
| marketing_posts | platform, text, scheduledFor, status, publishedUrl | Marketing team | POST_TRANSITIONS | 2 years |
| marketing_emails / marketing_deliveries | subject, body, segment, status, counts / emailId, uid, status, unsubscribeToken | Marketing team / server only | EMAIL_TRANSITIONS | 2 years |
| marketing_post_revisions | postId, version, the post as it was, byUid, at | Marketing team | append-only | With post |
| marketing_comments | subjectKind (post, task, campaign), subjectId, body, byUid, at | Marketing team | append-only | With subject |
| marketing_plans | startsOn, loadedMonths[], campaignIds | Marketing team reads; managers load | one per start date | Life of business records |
| marketing_niches | status, priority, statements[] with kind and evidence, researchedAt, verifiedAt | Marketing team | unresearched → emerging → active / paused | — |
| niche_evidence | nicheId, source, url, date, quality, summary | Marketing team | append-only | — |
| ai_runs | task, prompt version, provider, model, request, sources, output, warnings, failure, tokens, cost | The person who asked | RUNNING → DONE / FAILED | Words removed after 90 days (adjustable) by the outbox job |
| ai_usage | totals per month, and per person per day | Server only | counters | — |
| campaign_stages | campaignId, stage, action, record, actorUid, at | Marketing team | append-only | With campaign |
| campaign_reports | campaignId, figures counted from leads and spend, posts published, at | Marketing team | written once per completion | Life of business records |
| publish_attempts | postId, mode, outcome (published, rejected, unknown), error, at | Marketing team | append-only | 2 years |
| marketing_responsibilities | one of 13 responsibilities → uids | Marketing team reads; managers assign | replaced, audited | — |
| marketing_tasks | title, responsibility, assigneeUid, dueAt, status, campaignId | Marketing team | OPEN → DONE / CANCELLED | 2 years |
| marketing_consents | uid, granted, source, at | Server only | append-only | Kept after erasure as proof of consent; holds the uid and no contact details |
| marketing_connections | last test of each platform: ok, account name, error, at | Marketing team | replaced on each test, audited | — |
| job_states / job_runs | last start, success, failure, lease, alert / one row per run that did something, failed or was started by hand | `crm:configure` | — | current state / 30 days (removed by the outbox job) |
| audit_logs | actorUid, action, resource {kind,id}, before/after, ip (optional), at | `audit:read` only | append-only | 7 years |
| domain_events | type, subject, payload, dispatchedAt | Server only | outbox | 90 days |
| automation_rules / automation_executions | trigger, conditions, actions / executionId, status, attempts, error | `crm:configure`, `notification:monitor` | — | executions 12 months |
| cms_documents / cms_revisions / cms_redirects | type, slug, status, draftRevisionId, publishedRevisionId / blocks, seo / fromPath, toPath | CMS roles; public read via server of published only | CMS_TRANSITIONS | Revisions kept indefinitely |
| media_assets | storagePath, url, width, height, alt, credit, rightsAttested, uploadedBy | Uploader, CMS roles | — | Until removed |
| support_tickets | name, contact, subject, message, replies[], notes[] (internal), status | `support:manage`; customer sees own ticket without notes | OPEN → IN_PROGRESS → RESOLVED / CLOSED | 2 years |
| analytics_events | type, subject, at (no PII) | `reports:platform` | append-only | 25 months |
| rate_limits | bucket key → count, resetAt | Server only | TTL | 1 day |
| platform_settings | payments {viewingDepositMinor, reservationDepositMinor, approvedBy}; brand rules; AI limits; automation pause | `settings:manage`; `marketing:approve`; `ai:configure`; `crm:configure` | audited | — |

Relationships: users 1–1 agents; agencies 1–n agents; agents 1–n properties; properties 1–n enquiries → leads (deduplicated per contact + agency); leads carry an optional customer type (`niche`); leads 1–n activities/tasks/viewings/assignments; viewings 0–n payments; payments 1–n payment_events; cms_documents 1–n cms_revisions.
