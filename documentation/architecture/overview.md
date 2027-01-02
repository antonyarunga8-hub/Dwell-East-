# Architecture overview

```
apps/
  web/        Next.js 16 App Router: public marketplace, portals (account, agent, agency, admin, CMS), REST API /api/v1
  mobile/     Expo SDK 58 + Expo Router: native Android/iOS app (customer + agent), same API
packages/
  domain/         Entities, state machines (property, lead, viewing, payment, CMS), lead scoring/routing, automation rules,
                  90-day plan, niches, marketing roles, AI task and answer rules
  permissions/    Roles → permissions, resource-level policies (own / agency / any)
  validation/     Zod schemas shared by API, web forms and mobile
  contracts/      API response/DTO types (public views never expose private fields)
  api-client/     Typed fetch client used by web client components and mobile
  config/         Environment schema + guards (e.g. dev auth refused in staging/production)
  design-tokens/  Logo shapes, colours (light/dark), typography, radius, spacing, motion
  utilities/      Money (minor units), Kenyan phone normalisation, slugs, IDs, EAT dates
infrastructure/
  firebase/   Firestore & Storage rules, composite indexes, emulator config, rules tests
  scripts/    Route generator, mobile build scripts, CI summary
assets/
  brand/        Logo files and brand guidelines
  screenshots/  Pictures of the running system
```

## Request flow
1. **Client** (web or mobile) → `/api/v1/...` with a Firebase ID token (`Authorization: Bearer`). In local development only, the `x-dev-user` header is also accepted.
2. **`handle()`** resolves the actor: it verifies the token, then loads `users/{uid}` to get roles and agency membership. It parses the body with the shared Zod schema and maps `DomainError` to an HTTP status.
3. **Service** (`server/services/*`) checks the permission and resource policy, and runs a `DocStore` transaction that writes state, an audit entry and the domain event together.
4. **Post-commit**, the domain events go to the automation engine, which sends notifications, creates tasks and assigns leads. Cache tags are expired.
5. **Integrations** (Daraja, WhatsApp Cloud API, Resend email, Expo push, Firebase Storage) sit behind adapters in `server/integrations/*`. An unconfigured adapter returns `null`, and the channel is recorded as `SKIPPED`. It is never faked as sent.

## Connected workflows (all covered by automated tests; see testing guide)
| Trigger | Effects |
|---|---|
| Public enquiry | Validates input → finds a duplicate lead by phone/email or creates a new one → scores it → routes it (listing agent / round-robin / agency queue) → notifies the agent → adds an activity to the CRM timeline → feeds admin reports |
| Viewing request | Slot lock (no double booking) → lead stage moves to VIEWING_REQUESTED → agent notified. Confirm → customer notified, lead moves to VIEWING_SCHEDULED. 24h reminder (idempotent). Complete → outcome recorded and a follow-up task created |
| Listing lifecycle | Agent submits → PENDING_REVIEW → admin approves (with verification evidence) → AVAILABLE and searchable. RENTED/SOLD/UNAVAILABLE/ARCHIVED remove it from search, the sitemap and the cache immediately |
| CMS | Draft → in review → approved → scheduled/published → archived. Each save creates a revision; restore is supported. Publishing expires the page, list and sitemap tags |
| M-Pesa | Idempotent initiation → STK Push → token-protected callback → transaction confirms the payment and creates a unique receipt mapping. Duplicate callbacks are no-ops. Uncertain outcomes go to RECONCILIATION_REQUIRED |

## Environments
`APP_ENV` = development | test | staging | production. Staging and production must use `DATA_STORE=firestore`. Dev identities are refused there, and production Daraja is refused unless `APP_ENV=production`. These checks run at startup (`packages/config`).
