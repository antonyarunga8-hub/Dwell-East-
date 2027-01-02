# Test results

## Run of 2027-01-01 (brand identity, README and screenshots)

Windows 11, `C:\dev\dwell-east`, on top of `6a2906a`, changes not committed at the time of the run.

| Command | Result |
|---|---|
| CI on `6a2906a`, before this work | **Green** (run 53127401401) |
| **Mobile builds** run 4 on `84ee435` | **Passed** (run 53125907679). Its pictures have not been looked at |
| `turbo run typecheck --force` | **10/10 workspaces, 0 errors**, one at a time. The first try, all at once, ran out of memory |
| `pnpm test --force` | **236 passed, 0 failed.** web 140, domain 35, validation 23, permissions 14, utilities 13, config 4, api-client 4, mobile 3 |
| Browser tests (Edge, `next start`, in-memory store) | **47/47 passed, but not in one pass.** See below |
| `next build`, with and without the developer sign-in | Both succeeded |
| `expo export` for Android and iOS | Succeeded. JavaScript only: the new icon and opening screen have not been built into an app |
| `pnpm audit --prod --audit-level high` | Passed. 2 moderate |
| Screenshots | 67 valid JPEGs, all listed in `assets/screenshots/README.md`, none duplicated |

**The browser tests.** The PC was short of memory and its processor was full. The first pass took an hour: 40 passed and 7 failed, all on time limits except one page that Windows refused for lack of resources. Of the 7, five passed on the next run and a sixth on the run after. No time limit in the tests was changed.

The seventh, the marketing API refusal test, also had a fault of its own: run alone, it had no test accounts, so the API answered "not signed in" instead of "not allowed". It now makes them first. It then passed in 41.5 seconds, run with a longer limit on the command line; its normal limit is 60.

**Not run:** the rules tests on this PC (CI runs them); a new mobile build; any physical phone; any live provider; a screen reader.

---

## Run of 2026-12-30 (pre-commit verification)

Windows 11, `C:\dev\dwell-east`, on top of `ec74fb1`, changes not committed at the time of the run.

| Command | Result |
|---|---|
| `pnpm typecheck --force` | **10/10 workspaces, 0 errors** |
| `pnpm test --force` | **236 passed, 0 failed.** web 140, domain 35, validation 23, permissions 14, utilities 13, config 4, api-client 4, mobile 3 |
| `pnpm test:rules` (Firestore and Storage emulators, Java 17) | **61/61 passed**: 12 identities and visitors who are not signed in |
| `next build` (production mode, placeholder Firebase values) | Succeeded. No test listing and no AI key name in the browser code |
| Browser tests (Edge, `next start`, in-memory store) | **47/47 passed**, in groups. One new test first failed because of a wrong file path in the test itself; it was corrected and its group rerun |
| Marketing API refusal test (one of the 47) | Every method of every marketing route except unsubscribe refused visitors, customers and agents |
| `expo export` for Android and iOS | Succeeded, 4.7 MB each. **This is JavaScript only. No native app was compiled** |
| `pnpm audit --prod --audit-level high` | Passed. 2 moderate, both `minimatch` 10.2.6 inside Expo's build tools |
| Snapshots | 87 valid JPEGs, all indexed. The 68 earlier ones match the commit |

**The campaign test that sometimes failed.** The fault was in the test. It gave one 5-second wait to four steps in a row: save, change page, load, draw. With the browser slowed ten times, the old test failed 5 out of 5 times at the place it first failed. The test now waits for each step's own signal, and no time limit was raised.
- At normal speed the new test passed 29 of 30 runs, then 15 of 15 on the final build. Windows put the PC to sleep during the one that failed (its log shows 07:33 to 07:41).
- Slowed ten times it passed 3 of 5. In the other two the server had answered, but drawing the page took more than 5 seconds. That limit was left in place because it would also catch a page that is really slow.
- Two more faults showed up when it was repeated on one server: the month calendar shows three posts a day, and all visitors shared one enquiry limit. The test now uses the day view and gives each visitor an address.

**Correction.** Earlier runs below say the rules tests need Java 21. They do not: they run here on Java 17. They need about 1.5 GB of free memory; one run today crashed without it.

**Defects found and fixed in this run**
1. Anyone could list the folders of listing and CMS pictures, and so find unpublished ones. Now a picture can only be opened by its address.
2. The AI spending limit could be passed: a retry, a request with no answer, or a second model answering was not fully counted.
3. The AI assistant could be switched on without anyone approving the provider's data terms.
4. A niche could hold a "verified fact" on weak evidence, and saving our own figures of zero marked it as emerging.
5. The plan gave a 2% stamp duty rate that no readable source confirmed, made five general claims without a source, and did not say which posts are general guidance.

**Not run:** the **Mobile builds** workflow, any native compilation, any phone, simulator or emulator; any live provider; real Firestore and Storage; a screen reader; lint, because no workspace defines a lint task.

---

## Run of 2026-12-29, night (marketing engine, AI assistant, mobile marketing, build pipeline)

Windows 11, `C:\dev\dwell-east`, on top of `ec74fb1`, changes not committed at the time of the run.

| Command | Result |
|---|---|
| CI on `ec74fb1`, before this work | **Green**, run 52574704280: database rules 31/31, browser 43/43, web services 78/78 |
| `pnpm typecheck` | **10/10 workspaces, 0 errors** |
| `pnpm test` | **233 passed, 0 failed.** web 137, domain 35, validation 23, permissions 14, utilities 13, config 4, api-client 4, mobile 3 |
| 31 automation rules, one by one | 31/31, in `testing/automation-rule-evidence.md` |
| `next build` (test build, and production mode with no dev sign-in and placeholder Firebase values) | Both succeeded. No test listing and no AI key name in the browser code |
| Browser tests (Edge, `next start`, in-memory store) | **46/46 passed**, in groups: 29 workflow and page tests, 16 axe scans of 52 pages, 1 tablet-width check. See the note below |
| `expo export` for Android and iOS | Succeeded, 4.7 MB each |
| Android native project from the app settings | Created. Not compiled: no Android SDK here |
| Snapshot script | 19 added, 0 refused. The 68 earlier files are byte-for-byte unchanged |
| `pnpm audit --prod --audit-level high` | Passed |

**Note on the browser tests.** The first full pass had 39 passes and 7 failures. Four were one contrast fault on the niches page and one was the results page being too wide on a phone: both fixed. One was a mistake in a new test. The last, saving a campaign, was slower than its 5-second limit; it passed unchanged on the next run. The cause was found on 2026-12-30: see above. The affected groups were then rerun on the fixed build. The groups that had passed were not repeated after those small style fixes.

**Tested with fakes, never live:** the AI provider, Facebook, Instagram, LinkedIn, Google, email, WhatsApp, push and M-Pesa.

**Not run:** the **Mobile builds** workflow; the apps on any phone, simulator or emulator; database rules for the seven new collections (CI will run them); real Firestore and its 39 new indexes; Expo's online package check, which timed out here (all 23 versions match the list shipped with Expo); a screen reader; lint, because no workspace defines a lint task.

---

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
