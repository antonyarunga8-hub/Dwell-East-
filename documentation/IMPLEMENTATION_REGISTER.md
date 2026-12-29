# Implementation register

Last updated: 2026-12-29. This is the live status of every feature. Update the row when the feature changes.

**Statuses**
- **Complete and verified:** built, and automated tests of it passed on 2026-12-29 (or on the date shown).
- **Implemented but not verified:** built and compiles, but no test proves it works.
- **Partially implemented:** some of the requirement is missing; the last column says what.
- **Blocked by external credentials or approvals:** cannot be finished or proven without an account, key or decision.
- **Not implemented.**

**What "verified" does not mean.** All service and browser tests run against the in-memory store with test identities. No feature has run against a real Firebase project, a real provider or a phone. That applies to every row below, so it is not repeated in each.

Test files: `W` = `apps/web/src/server/__tests__/workflows.test.ts`, `G` = `apps/web/src/server/__tests__/growth.test.ts`, `M` = `apps/web/src/server/__tests__/department.test.ts`, `E` = `apps/web/e2e/*.spec.ts`, `U` = package unit tests. Counts are in `TEST_RESULTS.md`.

## Marketplace
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Search, filters, location pages, SEO | Working | Honest empty states; landing pages in the sitemap | Done | Done | `properties` | None needed | E discovery, a11y-seo | Complete and verified | Maps are not built (row below) |
| Property page and enquiry | Working | Enquiry carries campaign credit | Done | Done | `enquiries`, `leads` | None needed | W Test A; E enquiry-crm, growth | Complete and verified | Gallery and lightbox have no interaction test |
| Viewing booking | Working hours and clashes only | Agent time off; only free times are offered; rescheduling can overlap its own slot | Done | Done | `agent_time_off`, `agent_slots` | None | W Test B; G; E growth | Complete and verified | No Google or Outlook calendar sync |
| Saved searches and alerts | Not built | Save, switch alerts, delete; daily alert for newly published homes only | Done | Done | `saved_searches` | Email and push need providers | G; E growth | Complete and verified (in-app alerts) | Needs the `search-alerts` job scheduled |
| Listing creation, moderation, evidence-based badge | Working | None | Done | Done | `properties`, `verification_records` | Storage bucket | W Test D | Complete and verified (service) | Photo upload has no automated test |
| Maps and distance search | Not built | None | — | — | — | Provider choice and key | — | Not implemented | Client must choose a provider |

## Property sourcing and acquisition
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Owner enquiry form | Not built | `/list-your-property`, with consent, spam trap and rate limit | Done | Done | `sourcing_opportunities` | None | G; E growth | Complete and verified | — |
| Pipeline, assignment, follow-ups | Not built | Stages, activity log, reminders, reopening | Done | `/sourcing` | `sourcing_opportunities`, `sourcing_activities` | None | U; G; E growth | Complete and verified | Needs the `sourcing-follow-ups` job scheduled |
| Duplicate detection | Not built | Matches on contact, home and existing listing; review required before approval | Done | Done | Same | None | U; G | Complete and verified | — |
| Ownership and mandate checks | Not built | Four recorded checks, private documents, every read audited | Done | Done | Same, plus private storage | Storage bucket | G; E growth | Complete and verified | Staff review only. It is **not** legal title verification and the UI says so |
| Approval and conversion to a listing draft | Not built | Nobody approves what they sourced or verified; the draft still needs photos and moderation | Done | Done | `properties` | None | G; E growth | Complete and verified | — |
| Sourcing report | Not built | Counts and conversion by officer and channel | Done | `/sourcing/report` | Reads existing records | None | E growth (page loads) | Implemented but not verified | Figures are not asserted by a test |

## CRM
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Lead capture, dedupe, scoring, routing, stages | Working | Manual lead entry with consent; stage history survives reassignment | Done | Done | `leads`, `lead_assignments` | None | W Test A; G; E | Complete and verified | — |
| Activities and tasks | Working | None on web; added to mobile | Done | Done | `crm_activities`, `crm_tasks` | None | W; E enquiry-crm | Complete and verified | — |
| Commission records | Not built | Record, approve, mark paid with a reference, void | Done | Lead page, `/agent/performance` | `commissions` | None | U; G | Complete and verified (service) | A record only: it never moves money |
| Performance reporting | Dashboard counts | Response time, conversion and commission; blank where there is no data | Done | `/agent/performance` | Reads existing records | None | G | Complete and verified (service) | — |
| Automation rules | Code only | 31 rules. Administrators can switch them, change delays and channels, read a log of every run, retry a failed step, and pause and resume everything. Paused events wait and then run | Done | `/admin/automation` | `automation_rules`, `automation_executions` | None | G; W; M; E department | Complete and verified | Triggers, conditions and wording are shown but stay in code |
| Support conversation | Email link only | Staff and customer replies in one thread; internal notes hidden | Done | Done | `support_tickets` | Email provider for email copies | G; E growth | Complete and verified | — |

## CMS
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Draft, review, approve, schedule, publish, restore | Working | None | Done | Done | `cms_documents`, `cms_revisions` | None | W Test C; E cms | Complete and verified | — |
| Landing pages, FAQ, announcements, navigation, footer | Could be published but **never appeared on the site** | Now shown; page addresses stay unique | Done | Done | Same | None | E cms (landing page, announcement, footer) | Complete and verified | Navigation links and FAQ pages use the same path but have no test of their own |
| Block editor | Working | Phone layout | Done | Done | Same | None | E growth (list page fits a phone) | Implemented but not verified | Editing blocks by hand is not browser-tested |

## Digital marketing
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Department overview | Not built | What waits for approval, late or failed posts, pipeline, next 7 days, budgets, recent activity. All counted from records | Done | `/marketing` | Reads existing records | None | M; E department, axe | Complete and verified | — |
| 13 responsibilities | Not built | Managers assign real team members. All 13 start as "Nobody assigned"; no account is created | Done | `/marketing/team` | `marketing_responsibilities` | None | M; E department | Complete and verified | The client decides who holds each |
| Team tasks | Not built | Added by people or by automation, given to whoever holds the responsibility, otherwise a manager is told | Done | `/marketing/tasks` | `marketing_tasks` | None | M; E department | Complete and verified | — |
| Campaign pipeline | Not built | Ten stages. Each needs a written record, and later ones need evidence such as an approval or a published post. History is never edited | Done | `/marketing/pipeline`, campaign page | `campaign_stages` | None | M (all ten stages); E department | Complete and verified | — |
| Campaigns with approval | Not built | Plan, review, activate, pause, complete; 13 types; tracked links; optional landing page that must be live before the campaign starts; ends by itself after its last day and saves a report | Done | `/marketing/campaigns` | `campaigns`, `campaign_reports` | None | U; G; M; E growth, department | Complete and verified | Needs the `marketing-campaigns` job scheduled |
| Lead attribution | Not built | First visit recorded and credited to the campaign | Done | Done | `leads`, `enquiries` | None | U; G; E growth | Complete and verified | Same browser session only |
| Spend and results | Not built | Spend entered from invoices; cost per lead and earnings from real records | Done | `/marketing/results` | `campaign_spend` | None | G; M | Complete and verified (service) | — |
| Social content calendar | Not built | Month, week and day; filters; images; a version per platform; move, cancel, approve; then record the live link as proof | Done | `/marketing/calendar` | `marketing_posts` | None for posting by hand | G; M; E growth, department | Complete and verified (posting by hand) | Marketing emails have no planned time; scheduled web pages stay in the CMS |
| Automatic publishing to Facebook, Instagram and LinkedIn | Not built | Built on the official APIs. Sent once, retried only after a clear refusal, never resent when the result is unclear, failures reported | Done | Calendar | `publish_attempts` | Meta, LinkedIn | M with a fake network only | Blocked by external credentials or approvals | Business accounts and app review. **Nothing has ever been published to a real account** |
| Figures from YouTube, Google Ads, Analytics and Search Console | Not built | Read from the platform's own answer; no figure is shown when there is none | Done | `/marketing/results` | — | Google | M with a fake network (Analytics only) | Blocked by external credentials or approvals | Accounts and keys. The Google Ads, YouTube and Search Console requests have no test of their own |
| Connection status and setup steps | A notice only | States: not connected, not tested, connected, error, by hand. "Connected" needs a real answer | Done | `/marketing/connections` | `marketing_connections` | — | M; E department | Complete and verified | — |
| TikTok and X publishing | Not built | Planned and approved here, posted by hand | — | Calendar | — | TikTok audit | — | Not implemented | TikTok keeps posts from unaudited apps private |
| Marketing consent record | A setting only | Every opt-in and opt-out is kept with its date and source | Done | Settings, unsubscribe page | `marketing_consents` | None | M; G | Complete and verified | Legal review of wording |
| Activity history | Audit log only | Marketing's own history | Done | `/marketing/activity` | `audit_logs` | None | M; E department | Complete and verified | — |
| Marketing email | Not built | Opted-in customers only, sent once each, one-click unsubscribe | Done | Campaign page | `marketing_emails`, `marketing_deliveries` | Resend | G with a fake provider; E growth (unsubscribe page) | Blocked by external credentials or approvals | Provider account, sending domain, `marketing-emails` job |

## Payments and notifications
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| M-Pesa (Daraja) deposits | Working against a fake gateway | None; left switched off | Done | Done | `payments`, `payment_events` | Daraja | W Test E (fake gateway) | Blocked by external credentials or approvals | Sandbox keys, public callback URL, approved amounts |
| In-app notifications | Working | New messages for sourcing, marketing, alerts and support | Done | Done | `notifications` | None | W; G | Complete and verified | — |
| Email, WhatsApp, push delivery | Built, never sent | New email and push messages. No new WhatsApp templates | Done | Settings | `notifications` | Resend, Meta, Expo | Fake providers only | Blocked by external credentials or approvals | Accounts, approved templates, EAS project |

## Accounts, administration and security
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Firebase sign-in | Built | None | Done | Done | `users` | Firebase | Test identities only | Blocked by external credentials or approvals | Firebase project |
| Roles and permissions | 7 roles | 4 team roles added; no existing role lost access | Done | Role-gated menus | `users.roles` | None | U; W; G; E | Complete and verified | — |
| Account erasure | Requests only | Reviewed erasure of personal data; payment records kept; blocked while commitments are open | Done | `/admin/erasure` | Many | Firebase Auth for the login itself | G | Complete and verified (service) | Retention periods need legal confirmation |
| Scheduled jobs | 9 jobs, no monitoring | 10 jobs. One run at a time, failures recorded, one alert per incident, late jobs noticed, run by hand | Done | `/admin/jobs` | `job_states`, `job_runs` | A scheduler | M; E department | Complete and verified (jobs); **none is scheduled**, because nothing is deployed | See `deployment/scheduled-jobs.md` |
| No test data on real pages | Refused by the server | See "Dummy data check" below | Done | Done | — | None | M; snapshot script | Complete and verified (local builds) | Repeat on the deployed site |
| Accessibility scan | Structure checks | Axe, WCAG 2.1 A and AA: 47 pages in light and dark at desktop and phone width. Text colours corrected on web and in the shared mobile palette | — | Done | — | None | E a11y-axe, a11y-seo | Complete and verified (automated web scan) | No screen-reader pass; the mobile apps are not tested at all |
| Platform snapshots | Not built | 68 JPEGs of the web platform with an index | — | — | — | — | `platform-snapshots/evidence/index.md` | Partially implemented | **No Android or iOS pictures**, and none of screens that need real records |
| Database rules | 31/31 in CI on 2026-12-23 | Unchanged: deny by default covers the new collections | — | — | `firestore.rules` | Emulator | Not rerun: local Java is 17, tests need 21 | Implemented but not verified (new collections) | CI run on this work |
| Database indexes | Present | 35 added for the new queries | — | — | `firestore.indexes.json` | Firebase | None. The in-memory store does not need indexes | Implemented but not verified | Deploy to staging and open every list |

## Mobile (Android and iOS)
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Customer app | Search, detail, enquiry, viewing, payments | Saved searches, live free times, support replies, correct saved heart on open | Shared API | Done | Shared | Firebase, EAS | Typecheck; Android and iOS bundles build | Implemented but not verified | Never run on a phone or emulator |
| Agent app | Leads | Viewings (confirm, new time, outcome, no-show) and tasks | Shared API | Done | Shared | Same | Same | Implemented but not verified | Same |
| Notification links | Working | New screens and search alerts open correctly | — | Done | — | — | U (mobile) | Complete and verified (mapping only) | Real push needs EAS |
| Sourcing, marketing and admin on mobile | Not built | None: these are web workspaces and fit a phone browser | — | Web | — | — | E growth (22 pages at 375 px) | Not implemented (native) | Build only if staff need it |
| Store builds | Not possible | None | — | — | — | EAS, Google, Apple | — | Blocked by external credentials or approvals | Accounts and confirmed app identifiers |

## Production readiness
| Requirement | Status | Remaining |
|---|---|---|
| Deployment | Blocked by external credentials or approvals | Nothing is deployed. Needs hosting, a domain and a Firebase project |
| Linting | Not implemented | `pnpm lint` runs no tasks: no workspace defines one |
| Shared rate limiting | Partially implemented | The limiter is per server instance |
| Administrator MFA | Not implemented | May change Firebase pricing; needs a decision |
| Legal review | Blocked by external credentials or approvals | Privacy policy and terms are drafts |
| Performance measurements | Not implemented | Needs a deployed site |
| Screen-reader pass | Not implemented | Automated axe scan only |

## Dummy data check (2026-12-29)
Source code, screens and builds were searched for invented listings, people, reviews, figures and activity.

| Found | Action |
|---|---|
| A production build made in a folder where the browser tests had run could show `[DEV FIXTURE]` listings on the home page for up to an hour, because Next.js keeps its data cache between builds | Fixed: cached data is tied to the environment and database. Tested, and confirmed by rebuilding over the same old cache |
| The "DEV FIXTURE" image was publicly served by every build | Fixed: served only by a development or test server |
| A staging or production build could be made with the developer sign-in picker on, and every build loaded its code | Fixed: the build stops, and no page of a real build loads it |
| The empty home page said "Our first homes are being reviewed", the guides page "Our team is writing practical guides", and homes without pictures "Photos coming soon" | Fixed: they now say there is nothing yet |
| Invented reviews, statistics, customers or partner logos | None found |
| CMS testimonial block | Kept. Editors must enter the consent reference for each quote |

Test accounts and listings exist only in automated tests and local development, in memory. The server refuses them in staging and production.

## Next steps, in order
1. Commit and push so CI runs the database rules tests on this work.
2. Create a Firebase staging project, deploy rules and indexes, and repeat the browser tests there. This is the largest unproven area.
3. Run the mobile app on an Android emulator or phone.
4. Connect the Daraja sandbox, an email provider and WhatsApp test numbers.
5. Legal review, administrator MFA, shared rate limiting, performance and screen-reader checks.
