# Environment variables

The schema lives in `packages/config/src/index.ts`; it is validated at startup and violations fail fast. `.env.example` is the template.

| Variable | Scope | Required | Notes |
|---|---|---|---|
| `APP_ENV` | server | yes | development / test / staging / production |
| `DATA_STORE` | server | yes | `memory` only works in development/test; `firestore` is enforced elsewhere |
| `DEV_AUTH_ENABLED` | server | no | Refused outside development/test |
| `NEXT_PUBLIC_DEV_AUTH` | web build | no | Shows the dev identity picker. **Never** set it for staging/production builds: with `APP_ENV` set to either, the build stops |
| `NEXT_PUBLIC_SITE_URL` | web | yes (deployed) | Canonical URLs, sitemap, OG tags |
| `NEXT_PUBLIC_FIREBASE_*` | web | yes (deployed) | Web app config from the Firebase console (public by design) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | server secret | yes (deployed) | Service account; store in the host's secret manager |
| `FIREBASE_STORAGE_BUCKET` | server | yes (deployed) | Media uploads |
| `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` | server | no | Local emulator |
| `DARAJA_ENV` | server | no | `sandbox` (default) / `production` (only with APP_ENV=production) |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY` | server secret | for payments | From Safaricom developer portal |
| `DARAJA_CALLBACK_URL` | server | for payments | Public HTTPS base URL of the callback route |
| `DARAJA_CALLBACK_TOKEN` | server secret | for payments | ≥24 random chars |
| `PAYMENTS_ENABLED` | server | no | Default false. Needs client approval to turn on |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | server secret | for WhatsApp | Meta Cloud API |
| `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | server secret | for WhatsApp webhooks | |
| `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY` | server | for email | `none` or `resend` |
| `META_PAGE_ID`, `META_PAGE_ACCESS_TOKEN` | server secret | for Facebook | Page id and long-lived Page token |
| `META_INSTAGRAM_ACCOUNT_ID` | server | for Instagram | Also needs the Page token |
| `LINKEDIN_ORGANIZATION_ID`, `LINKEDIN_ACCESS_TOKEN` | server secret | for LinkedIn | Token expires; plan to renew it |
| `YOUTUBE_CHANNEL_ID`, `YOUTUBE_API_KEY` | server secret | for YouTube totals | Key limited to the YouTube Data API |
| `GOOGLE_REPORTING_CLIENT_EMAIL`, `GOOGLE_REPORTING_PRIVATE_KEY` | server secret | for Analytics and Search Console | Service account with read access only |
| `GA4_PROPERTY_ID`, `SEARCH_CONSOLE_SITE_URL` | server | for Analytics / Search Console | |
| `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET`, `GOOGLE_ADS_REFRESH_TOKEN`, `GOOGLE_ADS_CUSTOMER_ID` | server secret | for Google Ads | OAuth client and an account that can see the ads |
| `GOOGLE_ADS_LOGIN_CUSTOMER_ID`, `GOOGLE_ADS_DEVELOPER_TOKEN` | server secret | no | Manager account; token only if Google issued one |
| `AI_PROVIDER` | server | no | `none` (default), `anthropic` or `compatible`. The assistant also stays off until an administrator sets a monthly limit |
| `ANTHROPIC_API_KEY` | server secret | for the assistant | Never in a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` value |
| `AI_MODEL` | server | no | Default `claude-opus-5-6`. Required with `compatible` |
| `AI_COMPATIBLE_URL`, `AI_COMPATIBLE_KEY` | server secret | for `compatible` | HTTPS address of an OpenAI-style service |
| `AI_INPUT_PRICE_USD`, `AI_OUTPUT_PRICE_USD` | server | for models with no built-in price | US dollars per million tokens, used for the spending limit |
| `CRON_SECRET` | server secret | yes (deployed) | Bearer token for `/api/cron/*` |
| `REVALIDATE_SECRET` | server secret | no | Reserved for external on-demand revalidation |
| `CMS_PREVIEW_SECRET` | server secret | yes (deployed) | HMAC key for preview links (dev uses a random per-process key) |
| `TRUSTED_PROXY_HOPS` | server | no | Number of trusted reverse proxies in front of the app (default 1); used for rate-limit client IPs |
| `ANDROID_CERT_SHA256`, `ANDROID_PACKAGE` | server | for App Links | Release signing SHA-256 fingerprint(s), comma-separated; enables `/.well-known/assetlinks.json` |
| `APPLE_TEAM_ID`, `IOS_BUNDLE_ID` | server | for Universal Links | Enables `/.well-known/apple-app-site-association` |
| `EXPO_PUBLIC_API_BASE_URL` | mobile | yes | API origin the app calls |
| `EXPO_PUBLIC_SITE_URL` | mobile | for deep links | Enables universal/app links when set |
| `EXPO_PUBLIC_DEV_AUTH` | mobile | no | Dev identity picker; never in store builds |
| `EXPO_PUBLIC_FIREBASE_*` | mobile | yes (deployed) | Firebase app config |
| `BUILD_NUMBER`, `APP_VARIANT` | mobile build | no | Set by the build workflow. `APP_VARIANT=emulator` allows plain HTTP and must never be used for a build people install |
| `EAS_PROJECT_ID` | mobile build | for builds/push | Created by the account owner |
