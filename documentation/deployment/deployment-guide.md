# Deployment guide

> No hosting, domain, Firebase project or paid service has been created. Each step below that creates an account or costs money needs the client's approval first.

## Recommended topology (proposal)
- **Web/API:** any Node 22 host that supports Next.js 16 (Vercel, Firebase App Hosting or Cloud Run). The app is stateless apart from the per-instance rate limiter (see security doc).
- **Data:** one Firebase project per environment (`dwell-east-staging`, `dwell-east-prod`). Separate projects isolate data and credentials.
- **Scheduler:** Cloud Scheduler / Vercel Cron calling `POST /api/cron/{outbox,lead-escalation,viewing-reminders,payment-sweep,cms-scheduled,sourcing-follow-ups,marketing-posts,marketing-emails,marketing-campaigns,search-alerts}` every 5 minutes with `Authorization: Bearer $CRON_SECRET`. All ten are safe to call every 5 minutes; without them, alerts, reminders and marketing emails are never sent. Each job is described in `scheduled-jobs.md`. Also point an outside monitor at `GET /api/health`: if the scheduler itself stops, nothing inside the app can notice.

## Steps per environment
1. Create the Firebase project. Enable Auth (Email/Password, Google), Firestore (region close to Kenya, e.g. `europe-west1`; **confirm with client**) and Storage.
2. Deploy rules and indexes: `npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage --project <id>` from `infrastructure/firebase`. Wait until every index shows as enabled. 35 were added on 2026-12-29 and have never run on real Firestore, so open every list in the sourcing, marketing, agent and admin workspaces on staging: a missing index appears as a server error whose log contains a link that creates it.
3. Create a service account with the *Firebase Admin SDK Administrator Service Agent* role. Put its credentials in the host's secret store.
4. Set environment variables (see `environment-variables.md`). Use `APP_ENV=staging|production` and `DATA_STORE=firestore`, and leave dev auth unset.
5. Build with `pnpm install --frozen-lockfile && pnpm --filter @dwell-east/web build`, then start with `pnpm --filter @dwell-east/web start`.
6. Location taxonomy: no seeding is needed. If the `locations` collection is empty, the server falls back to the reference list in `packages/domain/src/locations.ts` (geographic search targets, not inventory). Admin-managed overrides can be written to `locations` later.
7. Create the first super admin by setting `roles: ['SUPER_ADMIN']` on that user's `users/{uid}` document in the Firebase console. This is a one-time manual, audited step.
8. Point the scheduler jobs at the deployment. Configure Daraja and WhatsApp webhook URLs.
9. Smoke test: `GET /api/health` (store `firestore`, integrations true where expected), sign-up with email verification, the listing submit → approve flow, an enquiry, and a CMS publish.

## Health, logging, monitoring
- `GET /api/health` is for uptime checks.
- Server logs use `[api]`, `[daraja]`, `[health]` and `[automation]` prefixes. Ship them to the host's log service.
- In the admin portal, the Notifications page shows failed deliveries and automation failures, and the Payments page shows RECONCILIATION_REQUIRED.
