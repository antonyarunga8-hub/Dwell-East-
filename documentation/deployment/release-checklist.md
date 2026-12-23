# Release checklist

## Gate 1 — staging
- [ ] Firebase staging project created; rules and indexes deployed; `pnpm test:rules` green against the emulator
- [ ] Env validated (`/api/health` shows `store: firestore`), dev auth off, `NEXT_PUBLIC_DEV_AUTH` unset in the build
- [ ] Cron jobs scheduled and returning 200
- [ ] Daraja **sandbox** end-to-end: STK prompt received, callback processed, duplicate replay is a no-op
- [ ] WhatsApp templates approved; test number receives the `viewing_confirmed` message; delivery webhook moves the status to DELIVERED
- [ ] Email domain verified; verification and password reset emails received
- [ ] CI green: typecheck, unit/service tests, build, e2e, rules, audit
- [ ] Lighthouse (mobile, throttled) run on home, search and property pages; LCP/INP/CLS **measured and recorded**
- [ ] Accessibility pass (axe + keyboard + screen reader spot checks)

## Gate 2 — production
- [ ] Privacy policy and terms reviewed by Kenyan counsel; placeholders removed
- [ ] Retention periods confirmed; DPIA done; ODPC registration confirmed if applicable
- [ ] Deposit amounts and refund policy approved in writing; production Daraja go-live approved by Safaricom
- [ ] Backups, PITR and restore drill completed
- [ ] Admin MFA decision taken
- [ ] First super admin created; staff roles assigned on least privilege
- [ ] Real, authorised listings and photos loaded (no fixtures)
- [ ] Error monitoring and uptime checks active

## Gate 3 — mobile stores
- [ ] App identifiers confirmed; EAS project created
- [ ] Android AAB uploaded to internal testing; iOS build in TestFlight
- [ ] Store listings, data-safety and privacy labels completed
- [ ] Deep-link association files served from the production domain
- [ ] Store approval received (do not announce before this)
