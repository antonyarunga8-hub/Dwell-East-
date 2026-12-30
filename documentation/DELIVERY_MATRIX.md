# Delivery matrix

Rows 32 to 46 updated 2026-12-29; the rest date from 2026-12-23. **`IMPLEMENTATION_REGISTER.md` is the live status.** Workflow-level detail: `WORKFLOW_AUDIT.md`.

Status definitions:
- **TESTED** means automated tests covering the feature were executed on 2026-12-23 and passed (see `TEST_RESULTS.md`).
- **IMPLEMENTED** means the code is written and builds or typechecks, but has no automated test evidence.
- **BLOCKED** names the external dependency that stops progress.
- Nothing is **RELEASE_READY**: no environment is deployed, and the legal, payment and store approvals are outstanding.

| # | Feature | Status | Evidence / blocker |
|---|---|---|---|
| 1 | Monorepo, shared packages, design tokens | TESTED | 95 unit and service tests; typecheck 10/10 workspaces; frozen-lockfile install verified |
| 2 | Public homepage, search, filters, sort, pagination, location pages | TESTED | e2e `discovery.spec.ts` (desktop and mobile viewport); search service tests |
| 3 | Property detail (SSR/ISR, canonical, JSON-LD, gallery, share, favourite, similar) | TESTED (render/SEO, keyboard enquiry dialog) / IMPLEMENTED (gallery and lightbox interactions) | e2e property page, a11y-seo and keyboard tests |
| 4 | SEO: sitemap, robots, 404, metadata, canonical, redirects | TESTED | e2e robots/sitemap/404 and per-page title/description/canonical/OG audit on 8 pages; CMS redirects service-tested |
| 5 | Auth: Firebase email/Google, email verification gate, password reset | IMPLEMENTED; **BLOCKED** for live test | Needs a Firebase project. The verification gate is enforced server-side in `completeRegistration` |
| 6 | Server RBAC and resource policies | TESTED | permissions unit tests; isolation in workflow tests; e2e 401/403/404 checks |
| 7 | Firestore and Storage rules | TESTED | CI run 51394518233 (commit `e604fd7`): 31/31 rules tests passed on the emulator (7 identities, forged role claims, cross-agency isolation, no client writes). Locally blocked by Java 17 only. Fixed a listing-field exposure |
| 8 | Enquiry → CRM lead (dedupe, scoring, routing, notification, timeline) — Acceptance A | TESTED | service tests (3) + browser e2e |
| 9 | CRM pipeline, stages, lost reasons, assignment, escalation, tasks | TESTED (service) / IMPLEMENTED (web UI) | Test A suite; the agent UI is rendered in e2e |
| 10 | CRM automation engine (triggers, conditions, actions, idempotency, retries, logs) | TESTED | workflow tests (reminder idempotency, follow-up task, notifications) |
| 11 | Viewing lifecycle, no double booking, reminders, outcomes — Acceptance B | TESTED (service) / IMPLEMENTED (UI) | Test B, including a concurrent-booking race |
| 12 | Listing lifecycle, moderation and evidence-backed verification — Acceptance D | TESTED (service) | Test D (4 tests, including verification evidence records) |
| 13 | Agent listing form and media upload (declared size, magic bytes, dimensions, rights attestation) | IMPLEMENTED | typecheck/build; no automated upload test yet |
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
| 26 | Mobile app: discovery, search, detail, favourites, enquiry, viewing booking, sign-in/registration, inbox, account, payments (deposit), settings, agent leads and lead detail | IMPLEMENTED; typecheck clean, payloads compile-checked against server schemas; Android and iOS JS bundles build; link mapping TESTED (3 unit tests) | Not run on a device or emulator (no Android SDK, macOS or EAS) |
| 27 | Mobile builds (APK/AAB, iOS simulator/TestFlight) — Acceptance G | **BLOCKED** | Expo/EAS account, Google Play and Apple Developer accounts, confirmed app identifiers |
| 28 | Legal pages (privacy, terms) | IMPLEMENTED as **drafts** | Kenyan legal review required |
| 29 | CI (typecheck, tests, build, e2e, rules, audit) | TESTED | Run on `baa50ac` failed (mobile typecheck, audit). Run 51394518233 on `e604fd7`: all 3 jobs green, with counts (rules 31/31, e2e 17/17, web 23/23) |
| 30 | Performance targets (LCP < 2.0s, INP < 200ms, CLS < 0.1) | NOT MEASURED | Homepage initial JS is 193 kB gzipped; Firebase Auth moved to a lazy chunk. Lighthouse needs a deployed environment. No claim is made |
| 31 | Maps / geolocation | NOT_STARTED | Provider selection and approval |
| 32 | Search alerts (saved searches) | TESTED (2026-12-29) | Service and browser tests; needs the `search-alerts` job scheduled |
| 33 | Account erasure / anonymisation | TESTED (service, 2026-12-29) | Reviewed by an administrator; payment records kept |
| 34 | Support desk | TESTED | Replies are recorded and visible to the customer (see #37) |
| 35 | Deep links: `/.well-known/assetlinks.json` and `apple-app-site-association` | TESTED (404 until configured) / **BLOCKED** (signing identifiers) | Needs the Play App Signing SHA-256 and Apple Team ID |
| 36 | Agent time off | TESTED (2026-12-29) | Service and browser tests. Calendar sync is not built |
| 37 | In-platform support replies | TESTED (2026-12-29) | Service and browser tests |
| 38 | Property sourcing and acquisition | TESTED (2026-12-29) | See the register |
| 39 | Marketing department, pipeline, attribution, content calendar | TESTED (2026-12-29) | Publishing to Facebook, Instagram and LinkedIn and reading Google figures are built but **BLOCKED** until accounts exist; TikTok and X are posted by hand |
| 40 | Marketing email | TESTED with a fake provider; **BLOCKED** live | Email provider and domain |
| 41 | Commission records, performance, automation settings | TESTED (service, 2026-12-29) | See the register |
| 42 | 90-day plan, niches, scheduler, brand rules, role manual | TESTED (2026-12-29) | See the register |
| 43 | AI marketing assistant | TESTED with a fake provider; **BLOCKED** live | Provider key, monthly limit, data terms |
| 44 | Marketing on mobile | IMPLEMENTED | Typecheck and bundles only; never run on a device |
| 45 | Cloud test builds for iOS and Android | IMPLEMENTED | Workflow never run: it needs to be on `main` |
| 46 | 31 automation rules checked one by one | TESTED (2026-12-29) | `testing/automation-rule-evidence.md` |
