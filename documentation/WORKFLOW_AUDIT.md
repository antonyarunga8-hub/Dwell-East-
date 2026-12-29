# End-to-end business workflow audit — 2026-12-23

> **Historical record of 2026-12-23.** For current status see `IMPLEMENTATION_REGISTER.md`; for the latest checks see `TEST_RESULTS.md`.

Legend:
- **Implemented:** the code exists.
- **Tested:** an automated test executed and passed on this date.
- **Simulated:** tested against a fake provider or the in-memory store, not the real service.
- **Blocked:** needs an external account or credential.

Service tests are in `apps/web/src/server/__tests__/workflows.test.ts`; browser tests in `apps/web/e2e/`.

## A. Enquiry → CRM lead → assignment → agent activity → customer communication
| Step | Status | Evidence |
|---|---|---|
| Server-validated enquiry (Zod, consent required, honeypot, rate limit) | Tested | service Test A; e2e `enquiry-crm.spec.ts` (consent error shown, then success) |
| Lead created or deduplicated, source and property retained, scored | Tested | Test A |
| Routing: listing agent → agency fallback → escalation | Tested | Test A ×3 |
| Agent notification | Tested (IN_APP delivered); **Simulated** for email/WhatsApp/push (fake providers, status SUBMITTED); Blocked live | Test A |
| Lead visible in agent workspace; activity logged; timeline | Tested | e2e (agent page renders lead; activity via API appears in detail) |
| Customer sees `customerVisible` activities only | Tested (service); Implemented (web and mobile UI) | Test A / `myEnquiryDetail` |
| Admin reporting reflects the lead | Implemented; audit entries Tested | e2e admin audit call; reports not asserted numerically |
| Cross-agency / customer access to a lead | Tested (404) | e2e and Test A/F |

## B. Viewing request → availability → appointment → reminders → CRM timeline
| Step | Status | Evidence |
|---|---|---|
| Slot rules (45-min slots, 08:00–18:00 EAT, ≥2h notice, ≤60 days) | Tested | domain unit tests; Test B |
| No double booking incl. concurrent race (transactional slot locks) | Tested | Test B |
| Agent-defined time off / external calendar sync | **Not started.** Availability is working hours plus existing bookings only | — |
| Confirm / decline / reschedule / cancel; customer and agent notified | Tested (service, IN_APP); Simulated for other channels | Test B |
| 24h reminder, idempotent | Tested | Test B (sent once, second run 0) |
| Outcome → follow-up task; lead stage updates | Tested | Test B |
| Customer sees updated status (web and mobile) | Implemented | UI not browser-tested for this flow |

## C. CMS draft → review → approval → publish → cache → public page
| Step | Status | Evidence |
|---|---|---|
| Draft, revisions, submit, approve (no self-approval), schedule, publish, archive | Tested | Test C ×3; e2e Test C |
| Unauthorised roles cannot approve or publish | Tested | e2e (editor gets 403 on APPROVE) |
| Public page shows the approved version with SEO metadata | Tested | e2e (title from SEO, content visible) |
| Immediate cache expiry on publish and archive | Tested | e2e (404 → 200 → 404) |
| Script injection in content does not execute | Tested | e2e |
| Sitemap update | Implemented (tag expiry); e2e checks the sitemap is served, not its entries | — |

## D. Property submission → verification → approval → publication → search → availability
| Step | Status | Evidence |
|---|---|---|
| Agent submits; moderation by platform staff only; reject with reason | Tested | Test D ×3 |
| Approval without verification evidence keeps the listing UNVERIFIED (no implied badge) | Tested | Test D |
| Marking VERIFIED with evidence notes and a verification record | Tested | Test D (verification test added 2026-12-23) |
| Published listing in search and detail; RENTED/SOLD hide it from search | Tested | Test D; e2e discovery |
| Material edits send a live listing back to review | Tested | Test D |
| Photo upload (magic bytes, dimensions, rights attestation) | Implemented | No automated upload test |

## E. M-Pesa initiation → callback → validation → idempotency → ledger → reconciliation
| Step | Status | Evidence |
|---|---|---|
| Approval gate (amounts set by a super admin; `PAYMENTS_ENABLED`) | Tested | Test E |
| Idempotent initiation (same key → same payment) | Tested | Test E |
| STK Push to Daraja | **Simulated** (fake gateway); **Blocked** live (sandbox credentials) | Test E |
| Callback: token check, parse, unique receipt, duplicate no-op, amount mismatch flagged | Tested (service with synthetic callback bodies) | Test E |
| Immutable `payment_events` ledger | Tested | Test E (events asserted) |
| Sweep: timeout → EXPIRED / RECONCILIATION_REQUIRED | Tested | Test E |
| Admin reconciliation (note required, receipt uniqueness) | Tested (service); Implemented (UI) | Test E |
| Client cannot confirm a payment (rules and API) | Tested | rules test file (to run on CI); Test E |

## F. Agency isolation → agent permissions → inventory → leads → reporting
| Step | Status | Evidence |
|---|---|---|
| Agency apply / approve; invite; accept | Tested | Test F |
| Agents limited to their own records; agency admin to the agency's; other agencies get 404 | Tested | Test A/F; permissions unit tests |
| Agency reporting from real activity | Implemented | Dashboard counts not asserted |

## G. Support submission → admin queue → assignment → response → resolution → audit
| Step | Status | Evidence |
|---|---|---|
| Public submission (validation, honeypot, rate limit) | Tested (service) | Support desk test |
| Queue restricted to `support:manage` | Tested | Support desk test |
| Assignment, internal notes, resolve, close, re-open rule | Tested | Support desk test |
| Audit of each update | Tested | Support desk test |
| Response to the customer | **Implemented as staff email via mail client (mailto).** Replies are not sent or recorded by the platform | Gap: in-platform replies with a customer-visible thread are not started |

## H. Mobile customer and agent operations → shared backend → consistent web data
| Step | Status | Evidence |
|---|---|---|
| Mobile uses the same `/api/v1` through `@dwell-east/api-client` | Implemented; payloads typed against the server's Zod schemas (compile-checked) | mobile typecheck |
| Android and iOS JS bundles build (Hermes, production) | Tested | `expo export --platform all` |
| Firebase RN auth persistence included | Tested (bundle inspection) | — |
| Notification deep-link mapping | Tested | mobile unit tests |
| Running on emulator, simulator or device; push; deep links | **Blocked:** no Android SDK, no macOS, no EAS project | — |
| Same records visible on web after mobile actions | Implemented by design (single API and store); **not executed end-to-end** from a device | — |
