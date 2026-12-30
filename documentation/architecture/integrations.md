# Integrations

| Integration | Adapter | Status | Needs (client action) |
|---|---|---|---|
| Firebase Auth | `apps/web/src/server/auth.ts` (Admin SDK verifyIdToken), web `lib/auth-actions.ts`, mobile `lib/firebase.ts` | Implemented. Not yet run against a real project | Firebase project, web and mobile app registration, service account |
| Firestore | `server/store/firestore.ts` | Implemented. Rules tests pass on the local emulator and in CI | Firebase project (Blaze plan only if usage needs it; requires approval) |
| Firebase Storage | `server/integrations/blob.ts` | Implemented (server-side upload with magic-byte and dimension checks) | Storage bucket |
| Safaricom Daraja | `server/integrations/daraja.ts` | Implemented for **sandbox**. Not yet called against Safaricom (no credentials) | Sandbox app keys and passkey, public HTTPS callback URL, approved deposit amounts. Production shortcode and go-live approval later |
| WhatsApp Cloud API | `server/integrations/whatsapp.ts` + `/api/v1/webhooks/whatsapp` | Implemented: templates, opt-in check, signature-verified status webhook. Not yet sent for real | Meta Business account, verified number, **approved message templates** |
| Email | `server/integrations/email.ts` (Resend) | Implemented. Not yet sent | Provider choice/approval, verified sending domain |
| Push | `server/integrations/push.ts` (Expo Push API), mobile `lib/push.ts` | Implemented. Needs an EAS project | Expo/EAS account, FCM key (Android), APNs key (iOS) |
| Maps | Not implemented: location pages use the structured location model only | Pending approval | Choice of maps provider and API key (may be paid) |
| Facebook Page, Instagram, LinkedIn Page | `server/integrations/marketing.ts` | Publishing built against the official APIs and tested with a fake network. **Never run against a real account** | Business accounts, app review on each platform, then the variables in `deployment/environment-variables.md` |
| YouTube, Google Ads, Google Analytics, Search Console | Same file, reading figures only | Same | Google Cloud project, API access and read permission |
| TikTok, X | None: planned and approved here, posted by hand | By hand | TikTok keeps posts from unaudited apps private, so its API is not used |
| AI assistant | `server/integrations/ai.ts` | Anthropic, or an OpenAI-style service. Tested with a fake provider only; off | Approval of cost and data terms, then a key. See `../marketing/marketing-engine.md` |
| Analytics | Internal `analytics_events` + admin reports | Implemented (first-party) | Optional third-party analytics needs consent design and approval |

## Marketing connections
- What each platform needs, allows and limits: [publishing-platforms.md](publishing-platforms.md).
- `/marketing/connections` shows the state of each platform. **Not connected:** settings are missing, and the page names them. **Not tested:** settings exist but nothing has answered yet. **Connected:** the platform answered the last test. After a failed test it says why: access expired, permissions incomplete, temporarily unavailable, or an error with the platform's message. **By hand:** no usable API.
- Figures come only from a platform's own answer. With no connection, or an error, the page shows no figure instead of zero.
- A post is claimed before it is sent. A clear refusal is tried 3 times. An unclear result (timeout or 5xx) marks the post failed and asks a person to check, because sending it again could publish it twice.
- LinkedIn posts carry text and a link. Instagram needs one JPEG. Marketing emails go out when activated; they have no planned time.
- The website does not load Google Analytics. Adding it needs a consent design first.

## Delivery semantics
- `IN_APP` is `DELIVERED` once it is stored.
- `EMAIL`, `WHATSAPP` and `PUSH` become `SUBMITTED` when the provider accepts them. Only provider webhooks (WhatsApp `delivered`/`read`) move them to `DELIVERED`/`READ`. A failed send is `FAILED`, with the error recorded.
- If a channel is not configured, or the user hasn't opted in (WhatsApp), the record is `SKIPPED` with the reason.

## WhatsApp templates to submit for approval (proposed names)
`new_enquiry_agent`, `viewing_requested_agent`, `viewing_confirmed`, `viewing_reminder`, `payment_confirmed`, `listing_status_changed`. The wording must be approved by the client and by Meta before production use.
