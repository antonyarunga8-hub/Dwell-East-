# Report, 2026-12-29: marketing engine, AI assistant and cloud mobile builds

**The marketing workspace is ready for a team to use on a test server. The platform is not ready for production:** nothing is deployed, no outside account is connected and the apps have never run on a phone. Row-by-row status is in `IMPLEMENTATION_REGISTER.md`; commands and counts are in `TEST_RESULTS.md`.

## A. Starting point
CI on `ec74fb1` was green (run 52574704280). The workspace, 31 rules and 10 jobs already existed and were extended, not replaced.

## B. What exists now
| Capability | Status | Evidence or gap |
|---|---|---|
| 90-day plan: 97 posts, 6 emails, 13 article briefs, 13 listing slots | Implemented and verified | `marketing/90-day-plan.md`. Listing slots stay empty until a real listing exists |
| Calendar, approvals, versions, clashes, repeats | Implemented and verified | Dragging by mouse has no automated test |
| 27 niches with labelled evidence | Implemented and verified | The research itself has not been done |
| Role manual for all 13 responsibilities | Implemented and verified | `marketing/role-manual.md`. Nobody is assigned |
| Brand rules and image records | Implemented and verified (service) | Storage on a real bucket not tested |
| Customer type on leads; reports by niche | Implemented and verified | |
| 31 automation rules, checked one by one | Implemented and verified | `testing/automation-rule-evidence.md` |
| 10 scheduled jobs, documented and monitored | Awaiting configuration | Tested by hand and in tests. No schedule exists |
| AI assistant | Awaiting configuration | Tested with a fake provider only |
| AI article drafting in the CMS | Partially implemented | It writes the plan of an article, not the article |
| AI images; best posting times from our own results | Not started | |
| Publishing to Facebook, Instagram and LinkedIn | Blocked | Accounts and app review |
| TikTok, YouTube, X, WhatsApp Channels | By hand | `architecture/publishing-platforms.md` says why |
| Marketing screens in the phone app | Implemented but not externally verified | Never opened on a device |
| Cloud iOS and Android test builds | Implemented but not externally verified | The workflow has never run |
| TestFlight and store builds | Blocked | Apple, Google and Expo accounts |

## C. AI
Off until someone supplies a key, approves the provider's data terms and sets a monthly limit. It has no power to act: a person uses, edits or ignores each suggestion, and normal approval follows. The default is Claude Opus 5.6, with Anthropic's own fallback switched on for requests it declines.

## D. Cloud builds
GitHub's Mac machines build and photograph the iOS app at no cost while the repository is public; Expo EAS makes the signed builds. Comparison, signing, release and rollback are in `deployment/mobile-builds.md`.

## E. Snapshots
| Platform | Pictures |
|---|---|
| Web | 87: the 68 earlier ones unchanged, plus 19 |
| Android | 0 |
| iOS | 0 |

## F. Security and privacy
Keys stay on the server. The assistant is sent no lead names, messages, phone numbers or email addresses, and staff are told not to type them. Before switching it on: a data-processing agreement and a transfer assessment under the Kenya Data Protection Act.

## G. Blockers, all needing the client
1. Permission to push, which starts CI and makes the mobile workflow available.
2. A Firebase staging project and hosting.
3. An AI provider key, a monthly limit and approval of its data terms.
4. Facebook, Instagram, LinkedIn, email and WhatsApp accounts.
5. Expo, Apple and Google accounts, and the final app identifier.
6. People for the 13 responsibilities, a marketing budget and real, authorised listings.

## H. Next
Push; check CI and the first mobile build; file the pictures; then set up staging.

---

> The report below was written earlier the same day, before the work above.

# Report — 2026-12-29: marketing department, automation, jobs, snapshots

**The platform is not ready for production.** Nothing is deployed, no outside account is connected, and the mobile apps have never run on a device. Detail for each feature is in `IMPLEMENTATION_REGISTER.md`; commands and counts are in `TEST_RESULTS.md`.

| Acceptance gate | Status | Evidence | Still missing |
|---|---|---|---|
| No dummy data in production screens | Complete and verified on local builds | "Dummy data check" in the register; `department.test.ts`; the snapshot script refuses test listings | Repeat on the deployed site |
| Web snapshots are real, organised JPEGs with an index | Complete and verified | 68 files, `platform-snapshots/evidence/index.md` | Property details, sign-in and filled screens need real records or staging |
| Android snapshots | Not implemented | — | Android SDK with an emulator, or a phone |
| iOS snapshots | Not implemented | — | A Mac, or an Apple Developer account and an iPhone |
| CRM and CMS end to end | Complete and verified in local browser and service tests | `enquiry-crm`, `growth` and `cms-and-moderation` browser tests; `workflows.test.ts` | Never run on a real Firebase project. Editing CMS blocks by hand is not browser-tested |
| Marketing department operational | Complete and verified | `department` browser test, `department.test.ts` | People to hold the 13 responsibilities |
| Content calendar | Complete and verified | Same | — |
| Automation | Complete and verified | 31 rules; pause, retry, log and duplicate protection tested | Email, WhatsApp and push delivery need providers |
| Attribution uses real data | Complete and verified | `growth` browser test: a campaign link credits the enquiry it produced | Same browser session only |
| Truthful connection states | Complete and verified | `department.test.ts`, `/marketing/connections` | — |
| Automatic publishing and platform figures | Blocked by external credentials or approvals | Tested with a fake network only | Accounts and app review |
| Scheduled jobs documented and monitored | Complete and verified; none is scheduled | `deployment/scheduled-jobs.md`, `/admin/jobs` | A deployment, a scheduler, and an outside monitor on `/api/health` |
| Accessibility across platforms | Partially implemented | Axe finds no WCAG A or AA violation on 47 web pages | A screen-reader pass on the web, and any test at all on Android and iOS |

---

# Milestone completion report — 2026-12-23 (post-commit verification pass)

> **Historical record of 2026-12-23.** For current status see `IMPLEMENTATION_REGISTER.md`; for the latest checks see `TEST_RESULTS.md`.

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
- **Rules tests:** 31/31 passed in CI (Java 21 emulator). They were not run locally at the time. (Corrected 2026-12-30: they do run on Java 17.)
- **CI:** the run on `baa50ac` failed (mobile typecheck, audit). Run 51394518233 on `e604fd7` passed all three jobs, with count annotations confirming the tests executed.

## 10. Security findings
- **Fixed:** see `security/security.md` (six items).
- **Open:**
  - Per-instance rate limiter.
  - No admin MFA.
  - Manual erasure.
  - CSP review and penetration test.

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
8. Real, authorised listings and photography. (The brand logo was added on 2027-01-01: see `assets/brand`.)
9. Error-monitoring and backup approval (paid services).
10. A decision on whether `documentation/reference/Dwell East Master Blueprint v2.pdf` should stay in the **public** repository.

## 13. Next milestone
1. Move the working copy out of OneDrive. Install Android Studio (SDK and emulator) and run the app against the local web server: sign-in with dev identities, enquiry, viewing, agent lead update.
2. When a Firebase staging project exists: deploy rules and indexes, test the live sign-in and lazy SDK path, then the Daraja sandbox and WhatsApp test number.
3. Lighthouse on staging; screen-reader pass.
4. Build agent time-off, in-platform support replies, search alerts and automated erasure.
