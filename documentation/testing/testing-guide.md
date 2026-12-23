# Testing guide

| Suite | Command | What it covers |
|---|---|---|
| Package unit tests | `pnpm test` (turbo) or `pnpm --filter <pkg> test` | utilities (money, phone, slugs, dates), config guards, domain state machines, lead scoring/routing, payment decisions, permissions, validation schemas, api-client |
| Service / acceptance tests | `pnpm --filter @dwell-east/web test` | Acceptance workflows A–F, run through the real services, store transactions, automation and notifications against the in-memory store with fake providers (`apps/web/src/server/__tests__`) |
| End-to-end (browser) | `pnpm --filter @dwell-east/web build` with the test env (see `playwright.config.ts`), then `pnpm test:e2e` (set `E2E_CHANNEL=msedge` to reuse an installed browser) | Public discovery and SEO (desktop and mobile viewport), Test A in the browser, Test C in the browser including XSS-safety and immediate un-publish, admin gating |
| Firestore / Storage rules | `pnpm test:rules` (needs Java 21 and the Firebase emulator, downloaded via `npx firebase-tools`) | Public reads, own-data reads, server-only collections, and no client writes |
| Typecheck | `pnpm typecheck` | All packages and apps |
| Mobile | `pnpm --filter @dwell-east/mobile typecheck`; manual run on emulator/simulator (see mobile guide) | — |

## Acceptance tests ↔ automated tests
| Spec | Service test (`workflows.test.ts`) | Browser e2e |
|---|---|---|
| A — enquiry → CRM | `Test A — public enquiry to CRM` (3 tests: routing, fallback, stage rules, isolation, escalation) | `e2e/enquiry-crm.spec.ts` |
| B — viewing lifecycle | `Test B` (double booking incl. concurrent race, confirm, reminder idempotency, complete → follow-up, cancel frees slot) | — (manual UI check pending) |
| C — CMS publishing | `Test C` (3 tests: workflow, revisions, revalidation, scheduling, self-approval prevented) | `e2e/cms-and-moderation.spec.ts` |
| D — listing lifecycle | `Test D` (3 tests) | partial (search/detail in `discovery.spec.ts`) |
| E — M-Pesa | `Test E` (5 tests: approval gate, disabled flag, idempotent initiation, callback-only confirmation, duplicates, mismatch, cancel, unmatched, malformed, timeout, STK failure) using a **fake Daraja gateway**. Real sandbox not run | — |
| F — agency operations | `Test F` | — |
| G — mobile integration | Same API and services as A; mobile screens implemented | **Not run**: needs an emulator/simulator and dependency install |

Test data: `POST /api/dev/seed?listings=1` creates **labelled** fixtures (`[DEV FIXTURE]`, `*.invalid` emails). It only works with the in-memory store in development or test.
