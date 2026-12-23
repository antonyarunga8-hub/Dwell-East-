# ADR-003 — Server-authoritative writes, transactional outbox and idempotent automation

**Status:** ACCEPTED (engineering decision, documented for CTO review)

## Context
Firestore security rules alone cannot express agency isolation, lead routing, payment integrity or the CMS workflow without duplicating business logic in rules.

## Decision
1. **Clients never write to Firestore or Storage directly.** Rules deny all client writes (`infrastructure/firebase/firestore.rules`, `storage.rules`). Clients may read only public listings, locations and their own profile, notifications and favourites. All mutations go through `/api/v1/*`, which verifies Firebase ID tokens and enforces RBAC and resource ownership (`packages/permissions`).
2. **Transactional outbox.** A service writes its state change, the audit entry and a `domain_events` record in one transaction. After commit, the events are dispatched to the automation engine. The `outbox` cron sweeps anything left undispatched (for example after a crash).
3. **Idempotent side effects.** Each automation action has an execution ID derived from `(eventId, ruleId, actionIndex)`. Each notification has an idempotency key. A retried event therefore never sends a second message or creates a second task. Financial effects never run through automation; they only happen in the payment callback transaction.

## Consequences
- Web and mobile share one API and one set of business rules.
- Integration tests run all services against the in-memory store with the same transaction semantics: reads must happen before writes, and changes roll back on error.
