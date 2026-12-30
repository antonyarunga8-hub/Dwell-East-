# Testing guide

| Suite | Command | What it covers |
|---|---|---|
| Package unit tests | `pnpm test` (turbo) or `pnpm --filter <pkg> test` | utilities (money, phone, slugs, dates), config guards, domain state machines, lead scoring/routing, payment decisions, permissions, validation schemas, api-client |
| Service / acceptance tests | `pnpm --filter @dwell-east/web test` | Acceptance workflows A–F, run through the real services, store transactions, automation and notifications against the in-memory store with fake providers (`apps/web/src/server/__tests__`) |
| Sourcing, marketing and CRM growth | same command (`growth.test.ts`); browser: `e2e/growth.spec.ts` | Owner enquiry to listing draft, duplicate review, separation of duties, campaigns and attribution, marketing email consent, commission, time off, saved-search alerts, support replies, erasure, automation settings, 22 pages at phone width |
| Marketing department, automation controls, jobs, connections | same command (`department.test.ts`); browser: `e2e/department.spec.ts` | Responsibilities, tasks, all ten pipeline stages, landing pages, publishing outcomes, consent record, pause and retry, job lease, alerts, no test data outside tests, text contrast |
| 31 automation rules, one test each | same command (`automation-rules.test.ts`) | Trigger, conditions, action, success, failure, retry and no duplicates for every rule. With `RULE_EVIDENCE=1` it writes `automation-rule-evidence.md` |
| Plan, niches, scheduler, roles, AI assistant | same command (`marketing-engine.test.ts`), with a **fake** AI provider and network; browser: `e2e/engine.spec.ts` | Plan loading, no invented listings, clashes, dependencies, versions, evidence labels, limits, failures, permissions |
| Written plan and role manual | `packages/domain` (`marketing-documents.test.ts`) | No gaps. With `MARKETING_DOCS=1` it writes `../marketing/*.md` |
| Mobile builds and screens | GitHub Actions, **Mobile builds**, by hand | Simulator and emulator builds and pictures. Never run yet |
| Accessibility scan (axe) | part of `pnpm test:e2e` (`e2e/a11y-axe.spec.ts`) | WCAG 2.1 A and AA on 52 pages, light and dark, desktop and phone; no page wider than a tablet. It takes a while: on a PC short of memory, run one area at a time with `-g "marketing pages"` |
| Accessibility/SEO structural audit | part of `pnpm test:e2e` (`e2e/a11y-seo.spec.ts`) | lang, one h1, alt text, named controls, unique titles, description, canonical, OG on 8 public pages; keyboard enquiry dialog. Not a substitute for a screen-reader pass |
| End-to-end (browser) | `pnpm --filter @dwell-east/web build` with the test env (see `playwright.config.ts`), then `pnpm test:e2e` (set `E2E_CHANNEL=msedge` to reuse an installed browser) | Public discovery and SEO (desktop and mobile viewport), Test A in the browser, Test C in the browser including XSS-safety and immediate un-publish, admin gating |
| Firestore / Storage rules | `pnpm test:rules` (needs Java 17 or later and about 1.5 GB of free memory; the emulator is downloaded via `npx firebase-tools`; also runs in CI) | 12 identities, marketing and sourcing staff included, with forged role claims: public reads, own-data reads, listings API-only, server-only collections, cross-agency lead isolation, no client writes, no Storage uploads, deletions or folder listing |
| Typecheck | `pnpm typecheck` | All packages and apps |
| Mobile | `pnpm --filter @dwell-east/mobile typecheck`, `pnpm --filter @dwell-east/mobile test`, `npx expo export --platform all` (from `apps/mobile`, outside OneDrive); manual run on emulator/simulator (see mobile guide) | Typecheck, link mapping, Metro/Hermes bundle for Android and iOS |

## Acceptance tests ↔ automated tests
| Spec | Service test (`workflows.test.ts`) | Browser e2e |
|---|---|---|
| A — enquiry → CRM | `Test A — public enquiry to CRM` (3 tests: routing, fallback, stage rules, isolation, escalation) | `e2e/enquiry-crm.spec.ts` |
| B — viewing lifecycle | `Test B` (double booking incl. concurrent race, confirm, reminder idempotency, complete → follow-up, cancel frees slot) | — (manual UI check pending) |
| C — CMS publishing | `Test C` (3 tests: workflow, revisions, revalidation, scheduling, self-approval prevented) | `e2e/cms-and-moderation.spec.ts` |
| D — listing lifecycle | `Test D` (4 tests, incl. evidence-backed verification) | partial (search/detail in `discovery.spec.ts`) |
| E — M-Pesa | `Test E` (5 tests: approval gate, disabled flag, idempotent initiation, callback-only confirmation, duplicates, mismatch, cancel, unmatched, malformed, timeout, STK failure) using a **fake Daraja gateway**. Real sandbox not run | — |
| F — agency operations | `Test F` | — |
| G — mobile integration | Same API and services as A; request bodies compile-checked against server schemas | **Not run on a device**: needs an emulator/simulator |

Test data: `POST /api/dev/seed?listings=1` creates **labelled** fixtures (`[DEV FIXTURE]`, `*.invalid` emails). It only works with the in-memory store in development or test.
