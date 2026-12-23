# Milestone completion report — 2026-12-23 (post-commit verification pass)

The previous milestone was commit `baa50ac`. This pass verified that commit, fixed what verification found, and recorded what cannot be verified without external accounts. Workflow-level detail is in `WORKFLOW_AUDIT.md`; commands and counts are in `TEST_RESULTS.md`.

## 1. Implemented in this pass
- **Security:**
  - Firestore listings are API-only.
  - Evidence-backed verification records.
  - Rate-limit key hardened against spoofed `X-Forwarded-For`.
  - Upload size checked before buffering.
- **Contracts:** API client request bodies are typed from the server's Zod schemas (shared by web and mobile).
- **Mobile:**
  - Typecheck fixed.
  - Expo config corrected: native platforms only, no splash duplication, valid intent filters only.
  - `+not-found` screen; safe notification deep-link mapping with tests.
  - Consent and terms are validated before submit.
- **Web:**
  - Homepage canonical.
  - Firebase Auth SDK lazy-loaded (not on anonymous public pages).
  - Deep-link association routes, served only once signing identifiers are configured.
  - Admin moderation asks for evidence when changing verification.
- **CI:**
  - Actions on Node 24 versions.
  - Test counts published as annotations, so a job cannot pass with zero tests run.
  - Documented audit exception.
- **Docs:** `WORKFLOW_AUDIT.md`, `TEST_RESULTS.md`, `RELEASE_CHECKLIST.md` (moved to the documentation root, with deploy, rollback and per-store checklists), plus updates to the delivery matrix, security, the testing guide and environment variables.

## 2–3. Files
- **New:**
  - `apps/web/src/app/.well-known/*`
  - `apps/web/src/server/__tests__/http.test.ts`
  - `apps/web/e2e/a11y-seo.spec.ts`
  - `apps/mobile/app/+not-found.tsx`
  - `apps/mobile/src/lib/links.ts` (+ test) and `apps/mobile/vitest.config.ts`
  - `infrastructure/scripts/ci-test-summary.mjs`
  - `documentation/WORKFLOW_AUDIT.md`
- **Modified:**
  - Firestore rules and the rules test.
  - API client, validation, property service, moderation UI, session and Firebase client, upload route, http helper.
  - Mobile screens and config.
  - CI workflow, workspace audit config, `.env.example`, docs.
- **Moved:** the test results doc to `TEST_RESULTS.md` and the release checklist to `RELEASE_CHECKLIST.md`.

## 4. Architecture changes
- None to the ADRs.
- Request-body types now come from `@dwell-east/validation`. The API client gained a dependency on that package.

## 5. Database changes
- `verification_records` is now written (append-only). It was already documented.
- Rules: `properties` is fully denied to clients.
- No index changes.

## 6. APIs
- `POST /api/v1/admin/properties/{id}/moderation` accepts `evidenceNote`, which is required when verification changes.
- New: `GET /.well-known/assetlinks.json` and `GET /.well-known/apple-app-site-association`. Both return 404 until configured.

## 7–9. Tests and builds (executed 2026-12-23)
- **Typecheck:** 10/10 workspaces.
- **Unit and service tests:** 95/95.
- **Playwright:** 17/17.
- **Builds:** test and production `next build` both succeed.
- **Mobile:** `expo export` for Android and iOS succeeds.
- **Install:** frozen-lockfile install verified.
- **Audit:** high+ audit passes.
- **Rules tests:** not run locally (Java 21 needed). They run in CI.
- **CI:** the run on `baa50ac` failed (mobile typecheck, audit); both are fixed here. The result for this pass's commit is reported in the hand-over message, because it can only be known after pushing.

## 10. Security findings
- **Fixed:** see `security/security.md` (six items).
- **Open:**
  - Per-instance rate limiter.
  - No admin MFA.
  - Manual erasure.
  - CSP review and penetration test.
  - Rules tests need a green CI run as evidence.

## 11. Outstanding defects and gaps
- The mobile app has not run on a device, emulator or simulator.
- Live Firebase sign-in is untested, including the lazy-loading path.
- Agent availability is limited to working hours and bookings: no time off and no calendar sync.
- Support replies are not in-platform.
- Search alerts, maps and automated erasure are not started.
- Gallery/lightbox and photo upload have no automated tests.
- Under OneDrive, Metro bundling fails for an environmental reason (see `TEST_RESULTS.md`).

## 12. External inputs required (client action)
1. A Firebase project per environment (staging, production) and a region.
2. Daraja sandbox credentials and a public HTTPS staging URL. Then: deposit amounts, refund policy, production shortcode and Safaricom go-live.
3. A Meta WhatsApp Business account, phone number and approved templates.
4. Email provider choice and a verified sending domain.
5. Hosting choice and a domain (paid).
6. An Expo/EAS account, Apple Developer and Google Play accounts (paid), and confirmed app identifiers (`com.dwelleast.app` is a proposal).
7. Legal review of the privacy policy and terms; retention periods; DPIA; ODPC registration if applicable.
8. Real, authorised listings and photography, and the final brand logo.
9. Error-monitoring and backup approval (paid services).
10. A decision on whether `documentation/reference/Dwell East Master Blueprint v2.pdf` should stay in the **public** repository.

## 13. Next milestone
1. Confirm the CI `firestore-rules` job reports passing counts. Fix any rule failures it shows.
2. Move the working copy out of OneDrive. Install Android Studio (SDK and emulator) and run the app against the local web server: sign-in with dev identities, enquiry, viewing, agent lead update.
3. When a Firebase staging project exists: deploy rules and indexes, test the live sign-in and lazy SDK path, then the Daraja sandbox and WhatsApp test number.
4. Lighthouse on staging; screen-reader pass.
5. Build agent time-off, in-platform support replies, search alerts and automated erasure.
