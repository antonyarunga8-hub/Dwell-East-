# Security

| Control | Implementation |
|---|---|
| Authentication | Firebase Auth (email/password with required email verification; Google on web). The server verifies ID tokens with the Admin SDK (`server/auth.ts`), checking revocation. Mobile persists its session with AsyncStorage through Firebase. |
| Dev identities | `x-dev-user` is accepted only when `DEV_AUTH_ENABLED=true` **and** APP_ENV is development or test. Startup throws if it is enabled in staging or production. |
| Authorisation | Server-side RBAC plus resource policies (see `permissions-matrix.md`). Covered by unit and workflow tests, including cross-agency isolation. |
| Firestore / Storage rules | Deny by default. No client writes at all. Clients get a narrow read set (public listings, locations, own user/notifications/favourites). Tests live in `infrastructure/firebase/tests`. |
| Input validation | Shared Zod schemas validate every request body and query. Payload sizes are bounded. |
| Uploads | Server-side only. The file type is checked from magic bytes (JPEG/PNG/WebP), not the client MIME type. Limits are 10 MB and at least 400 px. Dimensions come from parsed headers. The uploader must attest to rights. Files get random object names. |
| Rate limiting | Per-IP, per-route fixed windows on enquiries, viewings, support, STK push, uploads, listing creation, search suggestions and the Daraja callback (`server/rate-limit.ts`). **Note:** this runs in memory per instance. Use a shared store (Firestore `rate_limits` or the edge) on multi-instance hosting. |
| Spam | A honeypot field on public forms, plus required consent. |
| Webhooks | Daraja: a secret path token compared in constant time, and an idempotent processor. WhatsApp: HMAC-SHA256 signature check over the raw body. Cron: a bearer secret compared in constant time. |
| CMS content | Blocks are typed and validated. Markdown is rendered with a safe subset (raw HTML is not rendered). Videos are only embedded from an allow-list (YouTube/Vimeo). No scripts are possible. An e2e test checks that an injected `<script>` does not run. Previews use HMAC-signed links that expire after 15 minutes. |
| Headers | `next.config.ts` sets CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy and Permissions-Policy. |
| CSRF | The API uses bearer tokens, not cookies, so a cross-site form cannot authenticate. No cookie-based session exists. |
| Secrets | Read only from env in `server/` modules (`server-only`). `.env*` files are git-ignored. The health endpoint reports booleans only. |
| Audit | Every privileged mutation writes `audit_logs` in the same transaction (actor, action, before/after). |
| Financial integrity | See `../payments/daraja.md`. The client cannot confirm a payment. Receipts are unique. Duplicate callbacks are no-ops. |
| Dependency scanning | CI runs `pnpm audit --prod --audit-level high`. |
| Error monitoring | Structured `console.error` server logs. **Pending:** choose an error-monitoring provider such as Sentry (may be paid; needs approval). |

## Known gaps / follow-ups
1. The rate limiter is per instance (see above).
2. No MFA for admin accounts yet. Recommended: enable Firebase Auth multi-factor (Identity Platform) for staff roles. This may change Firebase pricing, so it needs approval.
3. Account-erasure processing is manual (requests are recorded and audited). An automated anonymisation job still has to be built.
4. A penetration test by an independent party is recommended before launch.
