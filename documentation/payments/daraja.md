# M-Pesa (Safaricom Daraja) integration

**Status:** implemented for the **sandbox** and covered by automated tests. It has **not yet** been called against Safaricom's servers, because no sandbox credentials are available here. Real payments stay disabled until the client approves (`PAYMENTS_ENABLED=false`, and no deposit amounts are set by default).

## Flow
1. **Configuration gate:** `POST /api/v1/payments/stk-push` is refused unless `PAYMENTS_ENABLED=true`, Daraja is configured, and a super admin has recorded approved amounts in `platform_settings/payments` (audited). The amount always comes from settings and never from the client.
2. **Idempotent initiation:** the client sends a UUID `idempotencyKey`. `payment_idempotency/{sha256(uid:key)}` maps it to the paymentId, so a retried tap returns the same payment.
3. **Payment record:** created in INITIATED. The STK Push request is then sent. On success the payment moves to PENDING, with `MerchantRequestID` and `CheckoutRequestID` stored, plus `payment_checkouts/{CheckoutRequestID}` → paymentId. On error it moves to FAILED, with the provider error recorded.
4. **Callback** (`/api/v1/payments/daraja/callback/{DARAJA_CALLBACK_TOKEN}`), processed in a single transaction:
   - Unknown checkout → stored as an `UNMATCHED` event for investigation.
   - Same checkout and result code seen before → `CALLBACK_DUPLICATE` event, no state change.
   - Success: a `payment_receipts/{MpesaReceiptNumber}` doc is created (unique) and the payment moves to SUCCESSFUL. If that receipt is already linked to another payment, the payment goes to RECONCILIATION_REQUIRED instead.
   - Result codes map to FAILED or CANCELLED (1032 = cancelled by user).
   - A success arriving after local expiry, or a success whose amount doesn't match, goes to RECONCILIATION_REQUIRED. It is never auto-credited.
5. **Sweep** (`/api/cron/payment-sweep`, every 5 minutes): payments PENDING past the timeout are checked with the STK Query API. A failed or cancelled result is applied. "Success" without a receipt becomes RECONCILIATION_REQUIRED. No answer at all means EXPIRED.
6. **Reconciliation:** `payment:reconcile` admins resolve to SUCCESSFUL (needs an unused receipt number), FAILED or REVERSED. A note is mandatory and the action is audited.
7. **Client display:** web and mobile poll `GET /api/v1/payments/{id}` and only show "paid" when the server reports SUCCESSFUL.

## Identifiers (kept separate)
| Identifier | Where |
|---|---|
| Internal paymentId | `payments/{paymentId}` |
| Idempotency key | `payment_idempotency/{hash}` |
| CheckoutRequestID | `payments.checkoutRequestId`, `payment_checkouts/{id}` |
| MpesaReceiptNumber | `payments.mpesaReceiptNumber`, `payment_receipts/{receipt}` |

## Sandbox test procedure (once credentials exist)
1. Create a Daraja sandbox app and copy the consumer key and secret. Use the sandbox shortcode `174379` and its passkey from the portal.
2. Expose the staging URL over HTTPS. Set `DARAJA_CALLBACK_URL=https://<host>/api/v1/payments/daraja/callback` and generate a `DARAJA_CALLBACK_TOKEN` (the app appends it to the path).
3. Set `PAYMENTS_ENABLED=true` in **staging only**, and record test deposit amounts in Admin → Settings.
4. Book a viewing with a sandbox test MSISDN. Pay the deposit, then watch Admin → Payments (state, raw events).
5. To test duplicate protection, replay the same callback body with curl. The event log should show `CALLBACK_DUPLICATE` and the state should not change.

## Client decisions required
Deposit amounts and refund policy; production paybill/till number; go-live approval from Safaricom; who holds and settles funds. None of these are assumed in code.
