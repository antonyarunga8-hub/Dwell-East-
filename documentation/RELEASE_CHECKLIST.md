# Release checklist

Status as of 2026-12-30: **not release-ready.** Gate 0 was complete for `ec74fb1` (CI run 52574704280); the marketing engine added after it still needs a CI run. Its rules tests passed on the local emulator (61/61). Gates 1–4 depend on external accounts and approvals (see `COMPLETION_REPORT.md` §8).

## Gate 0 — repository (local / CI)
- [x] Workspace typecheck clean (10/10 turbo tasks, including mobile)
- [x] Unit and service tests green (`pnpm test`)
- [x] Web production build succeeds
- [x] Browser e2e green (see `TEST_RESULTS.md`)
- [x] Mobile JS bundles build for Android and iOS (`expo export`, Hermes)
- [x] Lockfile frozen-install verified (offline)
- [x] Dependency audit at high+ passes (with one documented build-time exception)
- [x] Firestore and Storage rules tests green on CI (31/31, Java 21)
- [x] GitHub Actions run fully green on `main` (`ec74fb1`)
- [x] The same for the marketing engine work (CI run 10 on `6a2906a`: see `TEST_RESULTS.md`)
- [x] **Mobile builds** workflow run (runs 2 to 4 passed on GitHub: simulator and emulator only). Pictures from run 3 checked and filed in `assets/screenshots/mobile`

## Gate 1 — staging
- [ ] The host overwrites `x-real-ip` on every request. If it does not, visitors can send their own and avoid the rate limits
- [ ] Firebase staging project; `firebase deploy --only firestore:rules,firestore:indexes,storage`
- [ ] Env validated: `/api/health` shows `store: firestore`; dev auth off; build made **without** `NEXT_PUBLIC_DEV_AUTH`
- [ ] All ten cron jobs scheduled, returning 200 and shown as working in `/admin/jobs`; an outside monitor reads `/api/health`
- [ ] All 39 indexes added on 2026-12-29 enabled; every list in the sourcing, marketing, agent and admin workspaces opened
- [ ] Owner document upload and private download checked against the real bucket
- [ ] Account erasure run on a test account, including deletion of its sign-in
- [ ] Daraja **sandbox** end-to-end: STK prompt, callback, duplicate replay is a no-op, sweep and reconciliation
- [ ] WhatsApp templates approved; test number receives `viewing_confirmed`; webhook moves the status to DELIVERED
- [ ] AI assistant, if wanted: data terms approved, key in the secret store, monthly limit set, a real answer read by a person
- [ ] Each marketing platform to be used is connected, tested in `/marketing/connections`, and has published one real post
- [ ] Email domain verified; verification and reset emails received
- [ ] Lighthouse (mobile, throttled) on home, search and property pages; LCP/INP/CLS **measured and recorded**
- [ ] Manual screen-reader pass (TalkBack and VoiceOver on the apps; NVDA on web) and an axe scan

## Gate 2 — production web
- [ ] Privacy policy and terms reviewed by Kenyan counsel; placeholders removed; DPIA; ODPC registration if applicable
- [ ] Retention periods confirmed
- [ ] Deposit amounts and refund policy approved in writing; Safaricom production go-live; `PAYMENTS_ENABLED=true` only then
- [ ] Backups, PITR and a restore drill completed
- [ ] Admin MFA decision; first super admin created; staff roles assigned on least privilege
- [ ] Shared rate limiting or WAF in front of the app (the in-process limiter is per instance); `TRUSTED_PROXY_HOPS` set for the host
- [ ] Real, authorised listings and photos loaded (no fixtures)
- [ ] Error monitoring and uptime checks active

## Gate 3 — Android (Google Play)
- [ ] Package name confirmed (`com.dwelleast.app` is a proposal)
- [ ] `eas init` (sets `EAS_PROJECT_ID`); FCM credentials uploaded to EAS for push
- [ ] `eas build -p android --profile testing` APK installed on at least two real mid-range devices: sign-in, search, enquiry, viewing, deposit (sandbox), push, deep link
- [ ] `eas build -p android --profile production` AAB uploaded to the **internal testing** track
- [ ] `ANDROID_CERT_SHA256` set on the web host (Play App Signing key) so `/.well-known/assetlinks.json` verifies App Links
- [ ] Store listing, screenshots from real inventory, data-safety form, content rating, privacy policy URL
- [ ] Closed testing → production review. Do not announce before approval

## Gate 4 — iOS (App Store)
- [ ] Apple Developer Program membership; bundle ID confirmed; APNs key in EAS
- [ ] iOS simulator pictures from the **Mobile builds** workflow checked (no Mac needed)
- [ ] `eas build -p ios --profile preview` then `eas submit -p ios --profile preview` to TestFlight; internal testers run the same flows as Android
- [ ] `APPLE_TEAM_ID` set on the web host so `/.well-known/apple-app-site-association` verifies Universal Links
- [ ] App Privacy labels, export-compliance answer (`ITSAppUsesNonExemptEncryption=false` is set), screenshots, review notes with a demo account
- [ ] App Review approval. Do not announce before approval

## Deployment and rollback (web)
1. **Deploy:** merge to `main`, then CI goes green. Build the release artifact once and promote the same artifact from staging to production.
2. **Before deploying a rules change:** run `pnpm test:rules`, then deploy rules first (they are deny-by-default, so this is backward compatible), then the app.
3. **Rollback the app:** redeploy the previous artifact or commit (on Vercel or Firebase App Hosting, promote the previous deployment; on Cloud Run, shift traffic to the previous revision). No data migration is involved, because the schema is additive.
4. **Rollback rules:** `git checkout <previous> -- infrastructure/firebase/firestore.rules` then `firebase deploy --only firestore:rules`.
5. **Payments incident:** set `PAYMENTS_ENABLED=false` (new STK pushes stop; callbacks for in-flight payments are still processed), then reconcile through Admin → Payments. Never edit payment documents by hand.
6. **Bad content publish:** in the CMS, unpublish or restore a previous revision. The cache expires immediately (ADR-004).

## Mobile rollback
- Store builds cannot be pulled back instantly. Halt a staged rollout (Play) or remove the version from sale (App Store), and ship a fixed build.
- The apps call the same `/api/v1`. Keep API changes backward compatible for at least one app release.
