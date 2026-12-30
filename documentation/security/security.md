# Security

| Control | Implementation |
|---|---|
| Authentication | Firebase Auth (email/password with required email verification; Google on web). The server verifies ID tokens with the Admin SDK (`server/auth.ts`), checking revocation. Mobile persists its session with AsyncStorage through Firebase. |
| Dev identities | `x-dev-user` is accepted only when `DEV_AUTH_ENABLED=true` **and** APP_ENV is development or test. Startup throws if it is enabled in staging or production. |
| Authorisation | Server-side RBAC plus resource policies (see `permissions-matrix.md`). Covered by unit and workflow tests, including cross-agency isolation. |
| Firestore / Storage rules | Deny by default. No client writes at all. Clients may read only public `locations` and their **own** user profile, notifications and favourites. Listing documents are **not** client-readable: they contain private fields (exact address, owner, verification evidence, rejection reasons), so listings are served only through the API's public projection. Role claims in tokens grant nothing in rules. Tests in `infrastructure/firebase/tests` cover all 7 roles, anonymous access and cross-agency access. |
| Input validation | Shared Zod schemas validate every request body and query. Payload sizes are bounded. |
| Uploads | Server-side only. A declared Content-Length is required, and oversized or chunked bodies are refused before buffering. The file type is checked from magic bytes (JPEG/PNG/WebP), not the client MIME type. Limits are 10 MB and at least 400 px. Dimensions come from parsed headers. The uploader must attest to rights. Files get random object names. |
| Rate limiting | Per-IP, per-route fixed windows on enquiries, viewings, support, STK push, uploads, listing creation, search suggestions and the Daraja callback (`server/rate-limit.ts`). The client key uses `x-real-ip`, or the proxy-appended (rightmost) `X-Forwarded-For` entry, never the spoofable leftmost one. Set `TRUSTED_PROXY_HOPS` when there are several proxies. **`x-real-ip` is trusted as sent, so the host must overwrite it on every request;** otherwise a visitor can choose their own address and avoid the limits. **Note:** this runs in memory per instance. Use a shared store (Firestore `rate_limits` or the edge) on multi-instance hosting. |
| Spam | A honeypot field on public forms, plus required consent. |
| Webhooks | Daraja: a secret path token compared in constant time, and an idempotent processor. WhatsApp: HMAC-SHA256 signature check over the raw body. Cron: a bearer secret compared in constant time. |
| CMS content | Blocks are typed and validated. Markdown is rendered with a safe subset (raw HTML is not rendered). Videos are only embedded from an allow-list (YouTube/Vimeo). No scripts are possible. An e2e test checks that an injected `<script>` does not run. Previews use HMAC-signed links that expire after 15 minutes. |
| Headers | `next.config.ts` sets CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy and Permissions-Policy. |
| CSRF | The API uses bearer tokens, not cookies, so a cross-site form cannot authenticate. No cookie-based session exists. |
| Secrets | Read only from env in `server/` modules (`server-only`). `.env*` files are git-ignored. The health endpoint reports booleans only. |
| Private owner documents | ID, ownership and mandate files are stored under `sourcing-private/`, never given a public URL, served only through a permission-checked route, and every read is audited. File type is checked from the content. |
| Separation of duties | The person who sourced, verified, authored or recorded something cannot approve it (super admins are exempt). |
| Marketing consent | Marketing email goes only to active customers who opted in. Unsubscribing needs no sign-in, and opening the link changes nothing until confirmed. |
| Audit | Every privileged mutation writes `audit_logs` in the same transaction (actor, action, before/after). |
| Financial integrity | See `../payments/daraja.md`. The client cannot confirm a payment. Receipts are unique. Duplicate callbacks are no-ops. |
| AI assistant | The key stays on the server. The model has no tools; its answer must fit a fixed form, and only two kinds of action exist (create a task, switch an existing rule). A person carries them out with their own permission. Record text is sent as marked data, never as instructions. Requests are rate-limited, limited in cost and recorded. |
| Mobile build pipeline | Started by hand, read-only token, no signing keys. The one outside action is fixed to a commit, and the test tool is checked against its published checksum. |
| Dependency scanning | CI runs `pnpm audit --prod --audit-level high`. See *Dependency exceptions* below. |
| Error monitoring | Structured `console.error` server logs. **Pending:** choose an error-monitoring provider such as Sentry (may be paid; needs approval). |

## Known gaps / follow-ups
1. The rate limiter is per instance (see above).
2. No MFA for admin accounts yet. Recommended: enable Firebase Auth multi-factor (Identity Platform) for staff roles. This may change Firebase pricing, so it needs approval.
3. Account erasure is built (Admin → Erasure) and starts only when an administrator approves it. Deleting the sign-in itself has not run against real Firebase Auth.
4. A penetration test by an independent party is recommended before launch.

## Fixed in the 2026-12-23 verification pass
1. **Listing documents were directly client-readable** (Firestore `get` on public statuses), which exposed private fields. Direct reads are now denied, and rules tests assert it.
2. **Upload size check could be bypassed** by omitting Content-Length (chunked body). A declared length is now required, and the file size is re-checked.
3. **Rate-limit evasion:** the IP was taken from the client-controlled leftmost X-Forwarded-For entry. It now uses the proxy-appended value (unit-tested).
4. **Health endpoint leaked internal error text.** It now returns a generic message.
5. **Unevidenced verification badges:** marking a listing VERIFIED or VERIFICATION_FAILED now requires an evidence note and writes an append-only `verification_records` entry (reviewer, decision, time). The public badge therefore always traces back to a recorded check.
6. **Client/server contract drift:** API client request bodies are now typed with the server's Zod input types, so web and mobile cannot compile a payload the server would reject on shape.

## Open items before launch
- Shared rate limiting or WAF (the in-process limiter is per instance).
- Admin MFA decision.
- CSP review and an external penetration test.

## Dependency exceptions (reviewed)
| Advisory | Package / path | Severity | Decision |
|---|---|---|---|
| GHSA-rwwr-mcmf-whxp | `plist` <5.0.1 via expo › @expo/config-plugins › xcode › simple-plist | high | **Accepted, build-time only.** Used by `expo prebuild` to edit the project's own iOS plist files. It is not shipped in the app or server bundle. The patched `plist@5` is ESM-only and cannot be loaded by `simple-plist`'s `require`, so forcing it would break iOS builds. Ignored via `auditConfig.ignoreGhsas` in `pnpm-workspace.yaml`. **Re-check on every Expo SDK upgrade.** |
| GHSA-q5xr-2c22-5qfr, GHSA-9qhm-wq3j-j774 and 5 lower | `node-forge` <1.5.0 via expo › @expo/cli | high | **Fixed 2026-12-29** with a pnpm override to `^1.5.0` (same major version). Used by the Expo command line only. Remove the override once Expo requires it. |
| GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 | `minimatch` via expo › @expo/fingerprint | moderate | Build-time tooling only (build fingerprinting). Below the CI threshold. Tracked for the next Expo upgrade. |
