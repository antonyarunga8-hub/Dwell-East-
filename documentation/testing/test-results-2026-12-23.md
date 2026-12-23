# Test results — 2026-12-23 (local, Windows 11, Node 26.15)

Every result below came from a run on this date. Failures found along the way are listed with the fixes made.

| Suite | Result |
|---|---|
| utilities | 13 / 13 passed |
| config | 4 / 4 passed |
| domain | 26 / 26 passed |
| permissions | 9 / 9 passed |
| validation | 14 / 14 passed |
| api-client | 3 / 3 passed |
| web service and acceptance workflows (`workflows.test.ts`) | **18 / 18 passed** (A ×3, B ×2, C ×3, D ×3, E ×5, F ×1, Support ×1) |
| Typecheck: web and all 8 packages | 0 errors |
| `next build` (production) | Succeeded (all app and API routes compiled). Built before the support-desk addition; rebuild pending |
| Playwright e2e (Edge, against `next start` on the test build) | **13 / 13 passed** (8 desktop, 5 mobile viewport) |
| Firestore / Storage rules tests | **Not run.** The emulator needs Java 21 (Java 17 is installed) and a firebase-tools download |
| Mobile typecheck / run | **Not run yet.** The Expo dependency install was still in progress when this was written |
| Daraja sandbox, WhatsApp, email, push (live) | **Not run.** No credentials |
| Lighthouse / Core Web Vitals | **Not run.** Needs a deployed environment and representative devices |

## Defects found by the tests and fixed
1. **Stale cache after publish or unpublish** (e2e Test C): a CMS page requested while it was a draft kept returning 404 for one more request after publishing. The cause was stale-while-revalidate tag invalidation. The fix uses immediate expiry (ADR-004). The same fix covers listings that become unavailable.
2. **Viewing reminder test clock** (service Test B): the viewing was 25h away, outside the 24h window. The test now advances time and also asserts that the reminder is idempotent and that the reminder notifications exist.
3. **Type errors**: wrong error code (`VALIDATION` → `VALIDATION_FAILED`) in media upload validation, a slug lookup typing issue, and dev-header typing.
4. **Health endpoint** returned raw internal error messages on failure. It now logs them server-side and returns a generic message.

## E2E notes
- The e2e build must use `NEXT_PUBLIC_DEV_AUTH=true` (test identities). Never ship such a build. The server also refuses dev identities outside development/test.
- When a user without access asks for a lead, the API returns 404 instead of 403. This is deliberate, so the lead's existence is not revealed, and the test asserts it.
