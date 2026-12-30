# Dwell East

A Kenyan real-estate platform, launching in Nairobi first. It combines a public marketplace, property sourcing, a CRM, a CMS, a marketing workspace, customer/agent/agency/admin portals, M-Pesa (Daraja) payments, WhatsApp, email and push notifications, and native Android and iOS apps. Everything runs on one shared API and one domain model.

> **Status:** development build. Nothing is deployed and no external accounts have been created. See [`documentation/IMPLEMENTATION_REGISTER.md`](documentation/IMPLEMENTATION_REGISTER.md) for the live status of every feature, and [`documentation/TEST_RESULTS.md`](documentation/TEST_RESULTS.md) for the latest checks.

## Quick start (local, no external services)
```powershell
pnpm install
Copy-Item .env.example apps/web/.env.local
pnpm dev:web
```
Open http://localhost:3000, go to **Sign in**, then **Development sign-in** and click **Load development fixtures**. This creates clearly labelled `[DEV FIXTURE]` accounts and listings in the non-persistent in-memory store. Pick any role (customer, agent, agency admin, editor, publisher, admin) to explore that role's portal.

Mobile: see [`documentation/deployment/mobile-builds.md`](documentation/deployment/mobile-builds.md).

## Repository
| Path | Purpose |
|---|---|
| `apps/web` | Next.js 16 App Router: marketplace, portals, CMS, admin and the REST API (`/api/v1`) |
| `apps/mobile` | Expo SDK 58 / React Native app for customers, agents and the marketing team |
| `packages/*` | Shared domain, permissions, validation, contracts, API client, config, design tokens, utilities |
| `infrastructure/firebase` | Firestore and Storage rules, indexes, emulator config, rules tests |
| `infrastructure/scripts` | Mobile build and icon scripts, CI summary |
| `documentation/` | Architecture, ADRs, database, API, marketing plan, security, payments, deployment, testing |

## Commands
| Command | Purpose |
|---|---|
| `pnpm typecheck` | Typecheck everything |
| `pnpm test` | Unit and service/acceptance tests |
| `pnpm test:e2e` | Playwright browser tests (build with the test env first; see the testing guide) |
| `pnpm test:rules` | Firestore and Storage rules against the emulator |
| `pnpm --filter @dwell-east/web build` | Production build |

## Ground rules baked into the code
- No fabricated inventory, people, reviews or statistics. Development fixtures are labelled and refused outside dev/test.
- Clients cannot write to the database. Every mutation goes through the API, which enforces RBAC, resource ownership and audit logging.
- Payments are confirmed **only** by verified Daraja callbacks. Duplicate callbacks are no-ops. Real payments stay off until the client approves them.
- Notifications are marked delivered only when a provider confirms delivery.

Owner: Antony Arunga (CTO).
