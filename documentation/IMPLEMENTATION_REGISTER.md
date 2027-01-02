# Implementation register

Last updated: 2027-01-01. This is the live status of every feature. Update the row when the feature changes.

**Statuses**
- **Complete and verified:** built, and automated tests of it passed on 2026-12-29 (or on the date shown).
- **Implemented but not verified:** built and compiles, but no test proves it works.
- **Partially implemented:** some of the requirement is missing; the last column says what.
- **Blocked by external credentials or approvals:** cannot be finished or proven without an account, key or decision.
- **Not implemented.**

**What "verified" does not mean.** All service and browser tests run against the in-memory store with test identities. No feature has run against a real Firebase project, a real provider or a phone. That applies to every row below, so it is not repeated in each.

Test files: `W` = `apps/web/src/server/__tests__/workflows.test.ts`, `G` = `apps/web/src/server/__tests__/growth.test.ts`, `M` = `apps/web/src/server/__tests__/department.test.ts`, `N` = `apps/web/src/server/__tests__/marketing-engine.test.ts`, `R` = `apps/web/src/server/__tests__/automation-rules.test.ts`, `E` = `apps/web/e2e/*.spec.ts`, `U` = package unit tests. Counts are in `TEST_RESULTS.md`.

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
| Each of the 31 rules on its own | Tested as a group | Trigger, conditions, action, success, failure, retry and no duplicates checked rule by rule. The page shows how rules run and each rule's last run | Done | `/admin/automation` | Same | None | R (31 tests); `testing/automation-rule-evidence.md` | Complete and verified | Email, WhatsApp and push steps end at a fake provider |
| Customer type on a lead | Not built | Agents set it; the page suggests types from the homes asked about; results are shown by type | Done | Lead page, `/marketing/results` | `leads.niche` | None | N; E engine | Complete and verified | — |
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
| Automatic publishing to Facebook, Instagram and LinkedIn | Not built | Built on the official APIs. Sent once, retried only after a clear refusal, never after a refused key or an unclear result; failures reported. States say why a connection stopped | Done | Calendar | `publish_attempts` | Meta, LinkedIn | M, N with a fake network only | Blocked by external credentials or approvals | Accounts and app review: see `architecture/publishing-platforms.md` |
| Figures from YouTube, Google Ads, Analytics and Search Console | Not built | Read from the platform's own answer; no figure is shown when there is none | Done | `/marketing/results` | — | Google | M with a fake network (Analytics only) | Blocked by external credentials or approvals | Accounts and keys. The Google Ads, YouTube and Search Console requests have no test of their own |
| Connection status and setup steps | A notice only | States: not connected, not tested, connected, error, by hand. "Connected" needs a real answer | Done | `/marketing/connections` | `marketing_connections` | — | M; E department | Complete and verified | — |
| TikTok and X publishing | Not built | Planned and approved here, posted by hand | — | Calendar | — | TikTok audit | — | Not implemented | TikTok keeps posts from unaudited apps private |
| Marketing consent record | A setting only | Every opt-in and opt-out is kept with its date and source | Done | Settings, unsubscribe page | `marketing_consents` | None | M; G | Complete and verified | Legal review of wording |
| Activity history | Audit log only | Marketing's own history | Done | `/marketing/activity` | `audit_logs` | None | M; E department | Complete and verified | — |
| Marketing email | Not built | Opted-in customers only, sent once each, one-click unsubscribe | Done | Campaign page | `marketing_emails`, `marketing_deliveries` | Resend | G with a fake provider; E growth (unsubscribe page) | Blocked by external credentials or approvals | Provider account, sending domain, `marketing-emails` job |

## Marketing engine (added 2026-12-29)
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| 90-day plan | Not built | 97 written posts, 6 emails, 13 article briefs, 13 listing slots with no invented listing. Loaded a month at a time as drafts | Done | `/marketing/plan` | `marketing_plans` | None | N; U; E engine; `marketing/90-day-plan.md` | Complete and verified | People to hold the roles, a budget decision, real listings, artwork and film |
| Promote a real listing | Not built | Caption made from the listing's own details; only homes on the market | Done | Calendar | Reads listings | None | N | Complete and verified (service) | A real listing |
| Scheduler | Calendar only | List view, 11 states, niche filter, repeats, dependencies, review deadlines, clash warnings, drag to move | Done | `/marketing/calendar` | `marketing_posts` | None | N; E engine, department | Complete and verified (service); dragging by mouse has no test | Best times need real results |
| Versions and comments | Not built | Every edit kept; comments on posts, tasks and campaigns | Done | Same | `marketing_post_revisions`, `marketing_comments` | None | N | Complete and verified (service) | — |
| Niches and evidence | Not built | 27 niches, all "not researched"; labelled statements; the starting ones are marked as written with AI and unchecked; a fact needs fair or strong evidence; counts from own records | Done | `/marketing/niches` | `marketing_niches`, `niche_evidence` | None | N; E engine | Complete and verified | The research itself |
| Brand rules and image records | Upload only | Voice, wording, image rights, approval, AI label; AI images refused for listings | Done | `/marketing/brand` | `platform_settings`, `media_assets` | Storage bucket | N; E engine (brand rules) | Complete and verified (service) | The final logo; images on a real bucket |
| Role manual and task templates | Titles only | Duties, skills, reporting line, approval, measures and ready-made tasks for all 13 | Done | `/marketing/team`; `marketing/role-manual.md` | None | None | N; U | Complete and verified | Client review; all 13 are still unassigned |
| AI assistant | Not built | 12 tasks, labelled answers, spending and daily limits, records, no power to act. Stays off until an owner approves the provider's data terms | Done | `/marketing/assistant` | `ai_runs`, `ai_usage` | Anthropic or another provider | N with a **fake provider**; E engine (shows "Not set up") | Blocked by external credentials or approvals | A key, a limit and a real test. Quality of real answers is unknown |
| AI article drafting in the CMS | Not built | Article plan only, linked from the CMS | Done | `/marketing/assistant` | Same | Same | N with a fake provider | Partially implemented | A person writes the article |
| AI images | Not built | Records and labels only | — | — | — | — | — | Not implemented | Needs a provider and a cost decision |
| Reports | Results only | By niche, source, response time, losses, team and period; download | Done | `/marketing/results` | Existing records | None | N; E growth | Complete and verified (service) | Figures from platforms need accounts |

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
| Accessibility scan | Structure checks | Axe, WCAG 2.1 A and AA: 52 pages in light and dark at desktop and phone width | — | Done | — | None | E a11y-axe, a11y-seo | Complete and verified (automated web scan) | No screen-reader pass; the mobile apps are not tested |
| Brand identity | Text badge and a placeholder app icon | Original logo, icons, favicon, sharing picture, web manifest and guidelines, all exported from one source | — | Header, footer, browser tab, phone app icon and opening screen | — | — | `assets/brand`; E a11y-seo | Complete and verified (web) | The new phone icon and opening screen have not been built or seen on a device. No trademark search |
| Platform snapshots | 68 web JPEGs | 68 kept unchanged, 19 added, each with its build, commit, date and data | — | — | — | — | `platform-snapshots/evidence/index.md` | Partially implemented | Pictures with the official logo, and the first iOS and Android ones, are in `assets/screenshots`. None of screens that need real records |
| Database rules | 31/31 in CI on `ec74fb1` (run 52574704280) | Database rules unchanged: deny by default. Storage tightened: pictures can be opened, but folders can no longer be listed. Checks now cover 12 identities, including marketing and sourcing staff, and 29 more collections | — | — | `firestore.rules`, `storage.rules` | Emulator | 61/61 on the local emulator (Java 17), 2026-12-30 | Complete and verified (emulator) | CI run on this work; a real Firebase project |
| Database indexes | Present | 4 more added for comments, versions, AI requests and evidence | — | — | `firestore.indexes.json` | Firebase | None. The in-memory store does not need indexes | Implemented but not verified | Deploy to staging and open every list |

## Mobile (Android and iOS)
| Requirement | Before this work | Work completed | Backend | Frontend | Database | Integration | Tests and evidence | Status | Remaining |
|---|---|---|---|---|---|---|---|---|---|
| Customer app | Search, detail, enquiry, viewing, payments | Saved searches, live free times, support replies, correct saved heart on open | Shared API | Done | Shared | Firebase, EAS | Typecheck; Android and iOS bundles build | Implemented but not verified | Never run on a phone or emulator |
| Agent app | Leads | Viewings (confirm, new time, outcome, no-show) and tasks | Shared API | Done | Shared | Same | Same | Implemented but not verified | Same |
| Notification links | Working | New screens and search alerts open correctly | — | Done | — | — | U (mobile) | Complete and verified (mapping only) | Real push needs EAS |
| Marketing on mobile | Not built | Overview, calendar with approvals and posting proof, campaigns, tasks, results, AI assistant | Shared API | Done | Shared | Same | Typecheck; Android and iOS bundles build | Implemented but not verified | Never run on a phone or emulator. Planning new work stays on the website |
| Sourcing and admin on mobile | Not built | None: these are web workspaces and fit a phone browser | — | Web | — | — | E growth (at 375 px) | Not implemented (native) | Build only if staff need it |
| Cloud test builds (iOS simulator, Android emulator) | Not built | A GitHub workflow that checks, builds, opens the app and photographs it. No Mac and no fee needed | — | — | — | GitHub Actions | Settings load; native Android project created; script and action versions pinned. Runs 2, 3 and 4 passed on GitHub (run 3: 52880908703) | Complete and verified (simulator and emulator) | Signed builds and real phones |
| Store builds | Not possible | Profiles for testers, TestFlight, Google internal testing and production; release steps | — | — | — | EAS, Google, Apple | — | Blocked by external credentials or approvals | Accounts and confirmed app identifiers |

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
1. Commit and push so CI repeats every check on this work, then start the mobile build workflow.
2. Create a Firebase staging project, deploy rules and indexes, and repeat the browser tests there. This is the largest unproven area.
3. Look at the workflow's pictures, then run the app on a real phone.
4. Connect the Daraja sandbox, an email provider and WhatsApp test numbers. Decide on the AI provider and its monthly limit.
5. Legal review, administrator MFA, shared rate limiting, performance and screen-reader checks.
