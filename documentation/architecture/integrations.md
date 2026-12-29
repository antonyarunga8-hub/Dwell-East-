# Integrations

| Integration | Adapter | Status | Needs (client action) |
|---|---|---|---|
| Firebase Auth | `apps/web/src/server/auth.ts` (Admin SDK verifyIdToken), web `lib/auth-actions.ts`, mobile `lib/firebase.ts` | Implemented. Not yet run against a real project | Firebase project, web and mobile app registration, service account |
| Firestore | `server/store/firestore.ts` | Implemented. Rules tests are written; the emulator has not been run on this machine | Firebase project (Blaze plan only if usage needs it; requires approval) |
| Firebase Storage | `server/integrations/blob.ts` | Implemented (server-side upload with magic-byte and dimension checks) | Storage bucket |
| Safaricom Daraja | `server/integrations/daraja.ts` | Implemented for **sandbox**. Not yet called against Safaricom (no credentials) | Sandbox app keys and passkey, public HTTPS callback URL, approved deposit amounts. Production shortcode and go-live approval later |
| WhatsApp Cloud API | `server/integrations/whatsapp.ts` + `/api/v1/webhooks/whatsapp` | Implemented: templates, opt-in check, signature-verified status webhook. Not yet sent for real | Meta Business account, verified number, **approved message templates** |
| Email | `server/integrations/email.ts` (Resend) | Implemented. Not yet sent | Provider choice/approval, verified sending domain |
| Push | `server/integrations/push.ts` (Expo Push API), mobile `lib/push.ts` | Implemented. Needs an EAS project | Expo/EAS account, FCM key (Android), APNs key (iOS) |
| Maps | Not implemented: location pages use the structured location model only | Pending approval | Choice of maps provider and API key (may be paid) |
| Social and advertising platforms | None. Posts are published by a person, who records the live link | Not connected | Business accounts and app review on each platform |
| Analytics | Internal `analytics_events` + admin reports | Implemented (first-party) | Optional third-party analytics needs consent design and approval |

## Delivery semantics
- `IN_APP` is `DELIVERED` once it is stored.
- `EMAIL`, `WHATSAPP` and `PUSH` become `SUBMITTED` when the provider accepts them. Only provider webhooks (WhatsApp `delivered`/`read`) move them to `DELIVERED`/`READ`. A failed send is `FAILED`, with the error recorded.
- If a channel is not configured, or the user hasn't opted in (WhatsApp), the record is `SKIPPED` with the reason.

## WhatsApp templates to submit for approval (proposed names)
`new_enquiry_agent`, `viewing_requested_agent`, `viewing_confirmed`, `viewing_reminder`, `payment_confirmed`, `listing_status_changed`. The wording must be approved by the client and by Meta before production use.
