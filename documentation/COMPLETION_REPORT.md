# Milestone completion report — 2026-12-23

## 1. Implemented functionality
- **Shared foundation:**
  - Monorepo with 8 shared packages: domain state machines for properties, leads, viewings, payments and the CMS; lead scoring and routing; automation rules; RBAC with resource policies; Zod validation; contracts; a typed API client; env guards; design tokens; utilities.
- **Web: public marketplace.** Home, search with filters, sort and pagination, rent/sale and location pages, property detail (ISR, JSON-LD, canonical), agent pages, neighbourhoods, guides, CMS pages, sitemap, robots, 404 and redirects.
- **Web: forms and auth.** Enquiry and viewing forms; support form; draft legal pages; Firebase sign-in/sign-up with an email-verification gate and password reset; agency application and join flows.
- **Customer portal:** saved homes, enquiries with timeline, viewings (cancel, accept reschedule, M-Pesa deposit), payments, notifications, settings with WhatsApp opt-in, password change and deletion request.
- **Agent and agency portal:** dashboard, leads list and pipeline, lead detail (activities, stage, assignment, tasks), viewings calendar, tasks, listings (form, photo upload, lifecycle), team invitations, profile.
- **Admin portal:**
  - Overview reports, listing moderation with verification, featured listings, payments and reconciliation.
  - Users and roles, agencies and agents, the **support desk (new)**, notifications monitor, audit log.
  - Payment settings.
- **CMS:** documents, a block editor with 13 block types, SEO, the review/approve/schedule/publish/archive workflow, revisions with compare and restore, signed previews and redirects.
- **Backend:**
  - 60+ REST endpoints and a transactional outbox.
  - An idempotent automation engine.
  - Notifications that report delivery truthfully.
  - Daraja STK Push, callback and sweep with separate identifiers and reconciliation.
  - WhatsApp, email and push adapters; server-side media upload; cron jobs; health checks.
- **Mobile (Expo SDK 58), source written:**
  - Tabs: discover, search with filters, saved, inbox, account.
  - Property detail with gallery, share, favourite, enquiry and viewing booking.
  - Sign-in, sign-up and verification.
  - Account screens: enquiries timeline, viewings with M-Pesa deposit, payments, settings and deletion.
  - Agent leads list and lead detail: log activity, change stage, complete tasks, call/WhatsApp/email.
  - Push registration, deep-link mapping, offline banner, and an original app icon and splash.
- **Infrastructure:** Firestore and Storage rules (deny-by-default, no client writes), 43 composite indexes, rules tests, CI workflow, `.env.example`.

## 2–3. Files
All files are new; the only pre-existing file (the blueprint PDF) was moved to `documentation/reference/`, unchanged. Since the previous checkpoint, this session added the mobile screens (`apps/mobile/app/**`), the support desk (service, API, admin page, test), the Playwright suite (`apps/web/e2e/*`, `playwright.config.ts`), CI (`.github/workflows/ci.yml`), `.env.example`, `README.md` and all of `documentation/**`.

## 4. Architecture changes
- **ADR-003 (new):** server-authoritative writes, the transactional outbox and idempotent automation.
- **ADR-004 (new):** immediate cache expiry. A defect found by e2e led to switching from stale-while-revalidate.
- No changes to the accepted ADR-001 and ADR-002.

## 5. Database changes
- Collections are documented in `database/collections.md`.
- Added a `support_tickets` index.
- Support tickets now carry bounded internal notes (at most 100).

## 6. APIs
- See `api/endpoints.md`, which is generated from the route files.
- New in this session: `GET /api/v1/support` and `PATCH /api/v1/support/{id}`.

## 7–9. Tests and builds (executed)
- **Package unit tests:** 69/69 pass.
- **Service and acceptance workflows:** 18/18 pass.
- **Playwright e2e:** 13/13 pass.
- **Typecheck:** web and packages are clean.
- **Production build:** succeeded.
- Details and the defects that were fixed are in `testing/test-results-2026-12-23.md`.
- **Not run:**
  - Firestore rules (needs Java 21 and the emulator).
  - Mobile typecheck and run (dependency install still in progress).
  - Live integrations (no credentials).
  - Lighthouse.

## 10. Security findings
- **Fixed:** the health endpoint leaked internal error text.
- **Open:**
  - The rate limiter is per instance.
  - There is no admin MFA.
  - Account erasure is a manual process.
  - CSP and penetration testing need review before launch.
- See `security/security.md`.

## 11. Outstanding defects and gaps
- The mobile app is not yet typechecked or run on a device.
- Deep-link association files are not served.
- Search alerts, maps and automated erasure are not started.
- Gallery/lightbox interactions and the upload flow have no automated tests.
- Acceptance test G (mobile) has not been executed.

## 12. External approvals and inputs required (client action)
1. Create a Firebase project per environment (staging, production) and choose the region.
2. Daraja sandbox credentials and a public HTTPS staging URL. Then: deposit amounts, refund policy, production shortcode and Safaricom go-live.
3. A Meta WhatsApp Business account, phone number and approved templates.
4. Email provider choice and a verified sending domain.
5. Hosting choice and a domain (paid).
6. An Expo/EAS account, Apple Developer and Google Play accounts (paid), and confirmed app identifiers.
7. Legal review of the privacy policy and terms; retention periods; DPIA; ODPC registration if applicable.
8. Real, authorised listings and photography, and the final brand logo.
9. Error-monitoring and backup approval (paid services).

## 13. Next milestone
1. Finish the mobile install, then typecheck and run the app on an Android emulator. Install the Android SDK, or use EAS once an account exists.
2. Run the rules tests on Java 21 (locally or in CI).
3. Once the client approves, push to GitHub so CI runs.
4. Set up the staging deployment, then do the Daraja sandbox and WhatsApp live tests.
5. Lighthouse measurements.
6. Build search alerts and automated erasure.
