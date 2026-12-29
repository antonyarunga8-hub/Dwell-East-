# Test results

## Run of 2026-12-29, evening (marketing department, automation, jobs, accessibility)

Windows 11, `C:\dev\dwell-east`, changes not committed at the time of the run.

| Command | Result |
|---|---|
| `pnpm typecheck` | **10/10 workspaces, 0 errors** |
| `pnpm test` | **173 passed, 0 failed.** web 78, domain 34, validation 23, permissions 14, utilities 13, config 4, api-client 4, mobile 3 |
| `next build` (test build) | Succeeded |
| `next build` (production mode, no dev sign-in, placeholder Firebase values) | Succeeded, 131 static pages. No test listing in its pages or browser code. Built without `APP_ENV=production`, which needs a real database |
| `next build` with `APP_ENV=production` and the developer sign-in on | Refused, as intended |
| `playwright test` (Edge, `next start`, in-memory store) | **43/43 passed**: 26 workflow and page tests (20 desktop, 6 phone), 16 axe scans of 47 pages, 1 tablet-width check. After a last change to how the developer sign-in list is loaded, the public-page scans and the CMS, marketing and enquiry tests were repeated |
| Snapshot script | 68 saved, 0 refused |
| `git diff --check` | Clean |

The browser tests were run one group at a time. In one go they failed twice with `ERR_INSUFFICIENT_RESOURCES`: the PC had about 1 GB of memory left because of other programs. No page was found repeating its requests.

**Not run:** database rules tests (need Java 21; CI runs them); real Firestore, including the 35 new indexes; any real social, Google, email, WhatsApp or M-Pesa account; the mobile apps on any device, and their bundles were not rebuilt after the colour change; a screen reader.

**Defects found and fixed in this run**
1. Test listings could leak into a production build through the build cache (see "Dummy data check" in the register).
2. Grey and green text was too pale for WCAG AA everywhere on the web, and the shared mobile palette had the same values. In dark mode the footer and agent panel were almost unreadable.
3. At tablet width the header wrapped, signed-in pages were wider than the screen and search filters were cut off.
4. Tables could not be scrolled with a keyboard on phones, and the logo's spoken name did not match its text.
5. The site had no browser icon. It now uses the mobile app's.

---

## Run of 2026-12-29 (sourcing, marketing, CRM growth and mobile additions)

Windows 11, working copy in `C:\dev\dwell-east`, changes not yet committed at the time of the run.

| Command | Result |
|---|---|
| `pnpm typecheck` | **10/10 workspaces, 0 errors** |
| `pnpm test` | **140 passed, 0 failed.** web 45, domain 34, validation 23, permissions 14, utilities 13, config 4, api-client 4, mobile 3 |
| `next build` (test build) | Succeeded |
| `next build` (production mode, no dev sign-in, placeholder Firebase values) | Succeeded, 112 static pages |
| `playwright test` (Edge, `next start`, in-memory store) | **24/24 passed** (18 desktop, 6 mobile viewport) |
| `expo export` for Android and iOS (clean install from the lockfile in a separate copy) | **Succeeded** for both, 4.5 MB `.hbc` each (Android 1809 modules, iOS 1812) |
| `pnpm audit --prod --audit-level high` | Exit 0 after the `node-forge` override. Before it, exit 1 because of newly published advisories |
| Search for keys and secrets in changed files | None found |

**Not run:** Firestore and Storage rules tests (local Java is 17; they need 21, so CI must run them); anything on a phone, emulator or simulator; any live provider; real Firestore, including the 27 new indexes; `pnpm lint` (no workspace defines a lint task).

The typecheck and all 140 unit and service tests were repeated in a clean install from the final lockfile and passed. The first typecheck there stopped before any task finished (0/10) without a compiler error; an uncached rerun passed 10/10, and the cause was not found. The browser tests ran before the `node-forge` change, which affects only the Expo command line.

**Defects found and fixed in this run**
1. Published announcements, navigation and footer content never appeared on the site, and landing pages and FAQs had no public page.
2. Campaign credit was lost when a visitor left the landing page quickly.
3. Several staff pages were wider than a phone screen.
4. The audit step would have failed on the next CI run (`node-forge`).

**Environment finding.** Some `node_modules` files in `C:\dev\dwell-east` still carry OneDrive markers from when the folder was copied, and Metro fails on them (`EINVAL: readlink`). Delete `node_modules` and run `pnpm install` before starting the mobile app from that folder.

---

# Earlier run: 2026-12-23

Latest local run: 2026-12-23 (verification pass). Windows 11, Node 26.15, pnpm 10.34. CI runs on Ubuntu, Node 22, Java 21.
Every result below came from a run on this date. Nothing is reported as passing without having been executed.

## Commands and results
| Command | Result |
|---|---|
| `pnpm typecheck --force` (turbo, 10 workspaces including mobile) | **10/10 successful, 0 errors** |
| `pnpm test --force` | **10/10 tasks successful: 95 tests passed, 0 failed**. utilities 13, config 4, domain 26, permissions 9, validation 14, api-client 3, mobile 3, web 23 (19 workflow + 4 http) |
| `next build` (test build with dev identities, for e2e) | Succeeded, 83 static pages |
| `next build` (production mode, no dev auth, placeholder public Firebase config) | Succeeded, 83 static pages |
| `playwright test` (Edge, against `next start`) | **17/17 passed** (11 desktop, 6 mobile viewport) |
| `expo export --platform all` (Metro, Hermes, in a copy outside OneDrive) | **Succeeded**: Android 1801 modules, iOS 1804 modules, 4.5 MB `.hbc` each |
| `expo config --type public` | Valid. Bundle ID and package `com.dwelleast.app`; scheme `dwelleast`; associated domains and intent filters generated when `EXPO_PUBLIC_SITE_URL` is set |
| `pnpm install --offline --frozen-lockfile` (clean copy) | Succeeded. The lockfile matches all workspaces |
| `pnpm audit --prod --audit-level high` | Exit 0: 2 moderate, 1 high (ignored with a documented reason, see `security/security.md`) |
| Firestore and Storage rules tests (`pnpm test:rules`) | **31/31 passed in CI** (run 51394518233, commit `e604fd7`, Java 21 emulator). Not run locally: Java 17 is installed and system Java was left unchanged |
| GitHub Actions on `e604fd7` | **Success**: verify (typecheck, tests, build, e2e 17/17, web 23/23), dependency-audit, firestore-rules (31/31). Remaining warning: `pnpm/action-setup@v4` targets Node 20 |

## Not executed (and why)
| Item | Reason |
|---|---|
| Mobile app on emulator, simulator or device | No Android SDK or emulator on this machine, no macOS/Xcode, no EAS project |
| Daraja sandbox, WhatsApp, email, push (live) | No credentials or accounts |
| Firebase Authentication live sign-in (including the lazy-loaded SDK path) | No Firebase project. e2e uses dev identities |
| Lighthouse / Core Web Vitals | Needs a deployed environment and representative devices. No performance claim is made |
| Screen-reader pass | Manual. The automated structural audit (`a11y-seo.spec.ts`) is not a substitute |

## Defects found and fixed in this pass
1. **Firestore rules exposed private listing fields:** a direct client `get` on a public listing returned the address line, owner UID and verification-evidence IDs. Listings are now API-only for clients. The rules tests assert it for every role.
2. **CI failed on `baa50ac`:**
   - The mobile typecheck had 4 errors: the splash config key, a missing `getReactNativePersistence` type, header typing, and a `null` passed where list components expect `undefined`.
   - The audit failed on a build-time-only `plist` advisory.
   - Fixed. GitHub Actions moved to Node 24 versions.
3. **Client payloads were not compile-checked against the server's validation:** the API client took `unknown` bodies. It is now typed with the server's Zod input types. This surfaced 9 mismatches in web and mobile (consent and terms sent as booleans instead of literal `true`, untyped stage, outcome, task-status and activity values). All fixed, with client-side messages added for unticked consent and terms.
4. **Homepage had no canonical URL** (found by the new a11y/SEO e2e audit). Fixed.
5. **Verification badge could be set without evidence:** moderators could mark a listing VERIFIED with no record of what was checked. An evidence note of at least 20 characters is now required, and each decision writes an append-only `verification_records` entry. Covered by a new service test.
6. **Rate-limit key could be spoofed:** the leftmost `X-Forwarded-For` entry was trusted. The key now uses the proxy-appended entry (`TRUSTED_PROXY_HOPS`). 4 new tests.
7. **Upload size was checked only after buffering:** uploads now require a declared size and check the file size before reading.
8. **Firebase Auth SDK on every public page:** about 47 kB gzipped loaded for anonymous visitors. It now loads on demand as a 38 kB lazy chunk, and the homepage's initial JS no longer includes it.
9. **Android intent filter for a non-existent route** (`/agency/join`). Removed, and a mobile `+not-found` screen added.
10. **Expo config declared web support** without `react-native-web`, which broke `expo export`. The app now declares `platforms: ['ios', 'android']`, since the website is the Next.js app.

11. **Flaky e2e Test A** (1 failure in 4 local runs): the test looked up its lead by name, but used a fixed phone number, and leads are de-duplicated by contact within an agency. A merge into an older open lead keeps the older name. The test now uses a unique phone per run. The suite passed twice afterwards (17/17).

## Environment finding (not a code defect)
Under the OneDrive-synced folder, Metro cannot resolve `firebase/auth`. OneDrive turns some `node_modules` files into reparse points (6,508 found), which Node reports as symlinks, so Metro's crawler skips them. The same commit bundles cleanly in a copy outside OneDrive, and CI (Linux) is unaffected. Recommendation: move the working copy to a path outside OneDrive, for example `C:\dev\dwell-east`.

## Earlier run (same day, commit `baa50ac`)
- Package tests 69/69, workflows 18/18, e2e 13/13.
- Defects fixed then: stale cache after publish (→ ADR-004 immediate expiry), the reminder test clock, three type errors, and the health endpoint leaking internal error text.

## E2E notes
- The e2e build must use `NEXT_PUBLIC_DEV_AUTH=true` (test identities). Never ship such a build. The server also refuses dev identities outside development/test.
- When a user without access asks for a lead, the API returns 404 instead of 403. This is deliberate, so the lead's existence is not revealed, and the test asserts it.
