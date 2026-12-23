# ADR-002 — Firestore first, phased PostgreSQL pathway for financial ledgers

**Status:** ACCEPTED (client decision; preserved)

## Decision
Phase 1 uses Firebase Authentication, Cloud Firestore and Firebase Storage. Financial processing uses strict idempotency and transactional updates. Financial ledgers will move to PostgreSQL when scale and reconciliation needs justify it. That migration needs explicit approval and will never happen silently.

## How phase 1 is built to make migration cheap
- All persistence goes through the `DocStore` interface (`apps/web/src/server/store/types.ts`), which has a Firestore implementation and an in-memory implementation. Services never import the Firebase SDK directly.
- Payment identifiers are separate, each with its own unique-mapping collection:
  - `payments/{paymentId}` holds the internal ID.
  - `payment_idempotency/{hash(uid:key)}` maps the client idempotency key to a paymentId.
  - `payment_checkouts/{CheckoutRequestID}` maps the checkout request to a paymentId.
  - `payment_receipts/{MpesaReceiptNumber}` maps the receipt to a paymentId. It is created inside the confirming transaction, so a receipt can credit at most one payment.
  - The design never renames a document from checkout ID to receipt ID.
- `payment_events` is append-only (immutable ledger lines). It maps directly to a relational `payment_events` table.

## Migration triggers (any one ⇒ raise a migration proposal)
1. More than ~5,000 successful payments a month, or finance needs SQL reconciliation against Safaricom statements.
2. Settlement or payout features (money owed to agents or agencies) are introduced, which need double-entry ledgers.
3. Audit or regulatory requests need ad-hoc relational queries that Firestore indexes can't serve within budget.
4. Multi-currency or refunds beyond single M-Pesa reversals.

## Proposed relational phase (to evaluate; not implemented)
- ORM: **Drizzle** is preferred for its SQL-first migrations and lightweight runtime that suits route handlers. **Prisma** is the alternative.
- Tables: `payments`, `payment_events`, `payment_receipts (unique receipt)`, `payment_checkouts (unique checkout_request_id)`, `payment_idempotency (unique (uid,key))`, `ledger_entries` (double entry).
- Approach: dual-write from `services/payments.ts` behind a feature flag. Run a nightly reconciliation diff. Cut reads over, then stop the Firestore writes.
- Managed Postgres is paid infrastructure and **requires client approval** before it is provisioned.
