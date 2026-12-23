# Delivery matrix

Last updated: 2026-12-23.

Status definitions:
- **TESTED** means automated tests covering the feature were executed on 2026-12-23 and passed (see `testing/test-results-2026-12-23.md`).
- **IMPLEMENTED** means the code is written and builds or typechecks, but has no automated test evidence.
- **BLOCKED** names the external dependency that stops progress.
- Nothing is **RELEASE_READY**: no environment is deployed, and the legal, payment and store approvals are outstanding.

| # | Feature | Status | Evidence / blocker |
|---|---|---|---|
| 1 | Monorepo, shared packages, design tokens | TESTED | 69 package unit tests; typecheck clean |
| 2 | Public homepage, search, filters, sort, pagination, location pages | TESTED | e2e `discovery.spec.ts` (desktop and mobile viewport); search service tests |
| 3 | Property detail (SSR/ISR, canonical, JSON-LD, gallery, share, favourite, similar) | TESTED (render/SEO) / IMPLEMENTED (gallery and lightbox interactions) | e2e property page test |
| 4 | SEO: sitemap, robots, 404, metadata, redirects | TESTED | e2e robots/sitemap/404; CMS redirects service-tested |
| 5 | Auth: Firebase email/Google, email verification gate, password reset | IMPLEMENTED; **BLOCKED** for live test | Needs a Firebase project. The verification gate is enforced server-side in `completeRegistration` |
| 6 | Server RBAC and resource policies | TESTED | permissions unit tests; isolation in workflow tests; e2e 401/403/404 checks |
| 7 | Firestore and Storage rules | IMPLEMENTED (tests written) | Rules tests not executed: the emulator has not been run here (needs Java 21 and a firebase-tools download) |
| 8 | Enquiry → CRM lead (dedupe, scoring, routing, notification, timeline) — Acceptance A | TESTED | service tests (3) + browser e2e |
| 9 | CRM pipeline, stages, lost reasons, assignment, escalation, tasks | TESTED (service) / IMPLEMENTED (web UI) | Test A suite; the agent UI is rendered in e2e |
| 10 | CRM automation engine (triggers, conditions, actions, idempotency, retries, logs) | TESTED | workflow tests (reminder idempotency, follow-up task, notifications) |
| 11 | Viewing lifecycle, no double booking, reminders, outcomes — Acceptance B | TESTED (service) / IMPLEMENTED (UI) | Test B, including a concurrent-booking race |
| 12 | Listing lifecycle and moderation — Acceptance D | TESTED (service) | Test D (3 tests) |
| 13 | Agent listing form and media upload (magic bytes, dimensions, rights attestation) | IMPLEMENTED | typecheck/build; no automated upload test yet |
| 14 | CMS workflow, revisions, compare/restore, scheduling, preview links, redirects — Acceptance C | TESTED | service tests (3) + browser e2e including XSS check and immediate un-publish |
| 15 | CMS block editor UI | IMPLEMENTED | build only |
| 16 | Agency onboarding, invitations, team management, isolation — Acceptance F | TESTED (service) / IMPLEMENTED (UI) | Test F |
| 17 | Customer portal (saved, enquiries, viewings, payments, notifications, settings, deletion request) | IMPLEMENTED | build; APIs covered by service tests |
| 18 | Admin portal (overview, moderation, listings, users, agencies, payments, audit, notifications, settings) | IMPLEMENTED; gating TESTED | e2e admin gate; APIs service-tested |
| 19 | M-Pesa STK Push, callback, idempotency, duplicates, reconciliation — Acceptance E | TESTED with a fake gateway; **BLOCKED** for sandbox | Needs Daraja sandbox credentials and a public HTTPS callback URL |
| 20 | Payment amounts / go-live | **BLOCKED** | Client must approve deposit amounts and policy; `PAYMENTS_ENABLED=false` |
| 21 | WhatsApp notifications and delivery webhook | IMPLEMENTED; **BLOCKED** | Meta Business account, number and approved templates |
| 22 | Email notifications (Resend adapter) | IMPLEMENTED; **BLOCKED** | Provider approval and domain verification |
| 23 | Push notifications (Expo) | IMPLEMENTED; **BLOCKED** | EAS project, FCM and APNs credentials |
| 24 | Analytics and reports | IMPLEMENTED (first-party reports) | Service-level counters; no third-party analytics (needs consent design and approval) |
| 25 | Audit logging | TESTED | audit entries asserted in workflow tests |
| 26 | Mobile app: discovery, search, detail, favourites, enquiry, viewing booking, sign-in/registration, inbox, account, payments (deposit), settings, agent leads and lead detail | IMPLEMENTED (source written); **not yet typechecked or run** | Mobile dependency install was in progress at the time of this report. No emulator or Android SDK on this machine |
| 27 | Mobile builds (APK/AAB, iOS simulator/TestFlight) — Acceptance G | **BLOCKED** | Expo/EAS account, Google Play and Apple Developer accounts, confirmed app identifiers |
| 28 | Legal pages (privacy, terms) | IMPLEMENTED as **drafts** | Kenyan legal review required |
| 29 | CI (typecheck, tests, build, e2e, rules, audit) | IMPLEMENTED | Workflow not yet run on GitHub (nothing has been pushed) |
| 30 | Performance targets (LCP < 2.0s, INP < 200ms, CLS < 0.1) | NOT MEASURED | Lighthouse on a deployed environment is pending. No claim is made |
| 31 | Maps / geolocation | NOT_STARTED | Provider selection and approval |
| 32 | Search alerts (saved searches) | NOT_STARTED | — |
| 33 | Automated account erasure / anonymisation | NOT_STARTED | Requests are recorded; processing is manual |
| 34 | Support desk (public form → admin queue: assign, notes, resolve/close, audit) | TESTED (service) / IMPLEMENTED (UI) | `Support desk` workflow test |
