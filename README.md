<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/dwell-east-logo-dark.svg">
    <img src="assets/brand/dwell-east-logo.svg" alt="Dwell East" width="420">
  </picture>
</p>

<p align="center"><strong>Property discovery, enquiries and agent work on one platform. Launching in Nairobi first.</strong></p>

<p align="center">
  <a href="https://github.com/antonyarunga8-hub/Dwell-East-/actions/workflows/ci.yml"><img src="https://github.com/antonyarunga8-hub/Dwell-East-/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
</p>

![Dwell East home page](assets/screenshots/public/homepage-desktop.jpg)

> **Status: in development, not live.** Nothing is deployed, no real homes are listed, and no outside service is connected. Passing tests do not make it ready for production: see [what is left](#status-and-roadmap).

## What it is
Dwell East helps people find a home to rent or buy, and gives the people behind each listing one place to work. A website, an admin system and phone apps for Android and iPhone share one set of rules, one API and one database design.

| For | It offers |
|---|---|
| **Home seekers** | Search by area, price and type, saved homes and searches, enquiries, viewing bookings |
| **Owners** | A form to offer a property, followed by recorded ownership checks |
| **Agents and agencies** | Listings, leads, tasks, a viewing calendar and performance figures |
| **The Dwell East team** | Listing review, property sourcing, content, marketing, support and administration |

**What makes it different:** every listing is reviewed before it goes live, a "verified" badge needs recorded evidence, and a page with nothing to show says so instead of showing examples.

## Screenshots
Real pages from a local build. They are empty because there are no real records yet, and none were invented.

| Search and filters | Agent workspace |
|---|---|
| ![Search page with filters](assets/screenshots/public/property-discovery-desktop.jpg) | ![Agent dashboard](assets/screenshots/agent/agent-dashboard-desktop.jpg) |
| **Automation rules** | **90-day marketing plan** |
| ![Automation rules in the admin area](assets/screenshots/admin/automation-desktop.jpg) | ![Marketing plan](assets/screenshots/admin/marketing-plan-desktop.jpg) |

| Website on a phone | Menu on a phone | iPhone app | Android app |
|---|---|---|---|
| ![Home page at phone width](assets/screenshots/public/homepage-mobile.jpg) | ![Phone menu](assets/screenshots/public/navigation-mobile.jpg) | ![Discover tab on the iPhone simulator](assets/screenshots/mobile/app-discover-ios.jpg) | ![Search tab on the Android emulator](assets/screenshots/mobile/app-search-android.jpg) |

**[See all screenshots](assets/screenshots/README.md)**, with the date, platform and limits of each.

## Features
**Tested** means automated tests pass with test accounts and a temporary in-memory database. Nothing has yet run against a real Firebase project, provider or phone.

| Area | What is built | Status |
|---|---|---|
| Property discovery | Search, filters, area pages, saved searches with alerts | Tested. No map search |
| Listings | Creation, review, approval, evidence-based badge | Tested. Photo storage needs Firebase |
| Enquiries and viewings | Enquiry becomes a lead; only free times can be booked | Tested |
| Accounts | Sign-in by email or Google, registration, privacy and deletion requests | Built. Real sign-in needs Firebase |
| Agent CRM | Leads, scoring, routing, tasks, viewings, time off, commission records | Tested |
| Property sourcing | Owner form, pipeline, ownership checks, conversion to a draft listing | Tested |
| Content (CMS) | Draft, review, approve, schedule, publish, restore | Tested. Editing blocks by hand is not |
| Marketing | Campaigns, calendar, 90-day plan, results, role manual | Tested. No social account is connected |
| AI assistant | Drafts for a person to check | Switched off. No provider is set up |
| Automation | 31 rules and scheduled jobs, with logs and a pause switch | Tested. No scheduler runs them yet |
| Notifications | In-app, email (Resend), WhatsApp, push | In-app tested. The others need accounts |
| Payments | M-Pesa through Safaricom Daraja | Switched off. Tested with a simulated provider only |
| Phone apps | Search, enquiries, viewings, agent and marketing tools | Public tabs run on an iPhone simulator and Android emulator. Other screens have not been run on a device |

The [implementation register](documentation/IMPLEMENTATION_REGISTER.md) gives the status and evidence for every feature.

### Security and access
- Browsers and phones cannot write to the database. Every change goes through the API, which checks the person's role and what they own, and records it.
- Database and file rules deny everything by default and are tested in CI.
- A payment counts as paid only after Safaricom's own confirmation.
- Test sign-ins are refused in staging and production.

More: [security](documentation/security/security.md), [permissions](documentation/security/permissions-matrix.md), [privacy](documentation/security/privacy-and-compliance.md).

## Architecture
```mermaid
flowchart LR
  W[Website and admin<br/>Next.js] --> A[REST API<br/>/api/v1]
  M[Android and iPhone apps<br/>Expo, React Native] --> A
  A --> S[Services, permissions<br/>and automation]
  S --> D[(Firestore)]
  S --> F[(Firebase Storage)]
  S -.-> P[M-Pesa, WhatsApp,<br/>email, push]
```

| Part | Technology |
|---|---|
| Website, admin and API | Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript |
| Phone apps | Expo SDK 58, React Native 0.88, Expo Router |
| Database, files, sign-in | Cloud Firestore, Firebase Storage, Firebase Authentication. An in-memory store is used for development and tests |
| Validation | Zod, shared by the website, apps and API |
| Outside services | Safaricom Daraja, WhatsApp Cloud API, Resend, Expo push. Each stays off until it is set up |
| Tests | Vitest, Playwright, axe, Firebase emulators, Maestro |
| Tooling | pnpm workspaces, Turborepo, GitHub Actions |
| Hosting | **Not chosen.** Any Node 22 host that supports Next.js 16 will do |

| Folder | Contents |
|---|---|
| `apps/web` | Website, workspaces, admin and API |
| `apps/mobile` | Android and iPhone app |
| `packages/*` | Shared domain rules, permissions, validation, contracts, API client, config, design tokens, utilities |
| `infrastructure` | Firebase rules and indexes, build scripts |
| `assets` | [Brand files](assets/brand/brand-guidelines.md) and [screenshots](assets/screenshots/README.md) |
| `documentation` | Everything else |

## Run it on your computer
You need **Node.js 22 or newer** and **pnpm 10**. No outside account is needed.

```powershell
pnpm install
Copy-Item .env.example apps/web/.env.local
pnpm dev:web
```

Open http://localhost:3000, go to **Sign in**, then **Development sign-in**, and click **Load development fixtures**. This adds test accounts and listings marked `[DEV FIXTURE]`. Then pick a role to explore. They live in memory and disappear when the server stops.

For the phone apps, see [mobile builds](documentation/deployment/mobile-builds.md).

| Command | What it does |
|---|---|
| `pnpm typecheck` | Checks types in every workspace |
| `pnpm test` | Unit and service tests |
| `pnpm test:rules` | Database and file rules. Needs Java |
| `pnpm test:e2e` | Browser tests. Make a test build first: see the [testing guide](documentation/testing/testing-guide.md) |
| `pnpm --filter @dwell-east/web build` | Production build of the website |
| `pnpm --filter @dwell-east/web start` | Runs that build |

## Settings
Copy [`.env.example`](.env.example). It works as it is for local development. **Never commit a file with real values.**

| Variables | Purpose | Needed for |
|---|---|---|
| `APP_ENV`, `DATA_STORE` | Which environment this is, and where data is kept | Always |
| `NEXT_PUBLIC_SITE_URL` | Public address, used in links and sharing | Always |
| `DEV_AUTH_ENABLED`, `NEXT_PUBLIC_DEV_AUTH` | Test sign-ins. Refused in staging and production | Development only |
| `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_*` | Sign-in, database and files | Staging and production |
| `CRON_SECRET`, `REVALIDATE_SECRET`, `CMS_PREVIEW_SECRET` | Protect scheduled jobs, page refreshes and previews | Staging and production |
| `DARAJA_*`, `PAYMENTS_ENABLED` | M-Pesa payments | Payments |
| `WHATSAPP_*`, `EMAIL_*`, `RESEND_API_KEY` | Messages | Each channel |
| `AI_*`, `ANTHROPIC_API_KEY` | AI assistant. Costs money | The assistant |
| `EXPO_PUBLIC_*`, `EAS_PROJECT_ID` | Phone app settings | Phone apps |

Every variable is described in [environment variables](documentation/deployment/environment-variables.md).

## Tests and quality
Last full check: 1 January 2027, on a Windows PC. The CI badge at the top shows the latest run on GitHub.

| Check | Result |
|---|---|
| Type checking | 10 of 10 workspaces |
| Unit and service tests | 236 passed |
| Browser tests, with accessibility scans of 52 pages | 47 of 47 passed, 7 of them only when run again because the PC ran short of memory |
| Database and file rules | 61 tests, run in CI |
| Website production build | Succeeded |
| Phone app JavaScript, Android and iOS | Both bundles built |
| Phone apps on a simulator and emulator | Built and opened by GitHub on 31 December 2026, before the new icon |
| Dependency audit | Nothing high or critical. 2 moderate, in build tools |

Details and earlier runs: [test results](documentation/TEST_RESULTS.md).

## Status and roadmap
| | |
|---|---|
| **Built and tested** | Marketplace, CRM, sourcing, content, marketing, automation, administration |
| **Partly built** | AI drafting of articles (outline only). Social publishing: Facebook, Instagram and LinkedIn are built but untested with real accounts; TikTok and X are posted by hand |
| **Waiting for accounts or approval** | Firebase, hosting and domain, M-Pesa, WhatsApp, email, AI provider, app store accounts, legal review of the privacy policy and terms |
| **Waiting for real-device checks** | Both phone apps on physical phones, signed builds, push notifications, screen readers |
| **Not built** | Map and distance search, AI images |
| **Needed before launch** | Real, authorised listings and photographs, and a staging run of the [release checklist](documentation/RELEASE_CHECKLIST.md) |

## Documentation
- [Architecture](documentation/architecture/overview.md), [decisions](documentation/adr), [database](documentation/database/collections.md), [API](documentation/api/endpoints.md)
- [Deployment](documentation/deployment/deployment-guide.md), [scheduled jobs](documentation/deployment/scheduled-jobs.md), [backup and recovery](documentation/deployment/backup-and-recovery.md), [mobile builds](documentation/deployment/mobile-builds.md)
- [Payments](documentation/payments/daraja.md), [outside services](documentation/architecture/integrations.md)
- [Marketing engine](documentation/marketing/marketing-engine.md), [90-day plan](documentation/marketing/90-day-plan.md), [role manual](documentation/marketing/role-manual.md)
- [Brand guidelines](assets/brand/brand-guidelines.md), [all images](assets/documentation/visual-assets-index.md)

## Contributing and licence
There is no public contribution process yet. Changes go to `main` through the owner, and CI must pass.

**No licence has been granted.** The code is public to read, but there is no licence file giving permission to copy, change or reuse it.

Owner: Antony Arunga (CTO).
