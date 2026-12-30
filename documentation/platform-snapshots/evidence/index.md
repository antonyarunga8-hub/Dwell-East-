# Snapshot index

87 snapshots, all from the web platform. There are none from Android or iOS: neither app has run on a phone or simulator yet.

- **Environment, for every one:** a local test build (`next build` and `next start` on a Windows PC). Not staging and not production: neither exists yet.
- **Build:** the first characters of the web source tree and the packages tree. To check a commit, compare `git rev-parse <commit>:apps/web/src` and `git rev-parse <commit>:packages`.
- **Commit:** "+ changes" means the picture shows work that was not committed yet when it was taken.
- **Data:** "Empty test build" means no listings, customers, leads or payments. "Written plan, loaded as drafts" means the 90-day plan was loaded and nothing else. Staff and customer pages use test sign-ins.
- **Rendered and checked:** the page answered 200, finished loading, showed no error, logged none and contained no test listing. This proves the page displays. What each feature is proven to do is in `IMPLEMENTATION_REGISTER.md`.

## web/public-marketplace
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [home.jpg](../web/public-marketplace/home.jpg) | Web, desktop (1440 px) | Home page with no listings yet (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [neighbourhoods.jpg](../web/public-marketplace/neighbourhoods.jpg) | Web, desktop (1440 px) | Neighbourhoods (`/neighbourhoods`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [for-agents.jpg](../web/public-marketplace/for-agents.jpg) | Web, desktop (1440 px) | Information for agents (`/for-agents`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [support.jpg](../web/public-marketplace/support.jpg) | Web, desktop (1440 px) | Support (`/support`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [privacy.jpg](../web/public-marketplace/privacy.jpg) | Web, desktop (1440 px) | Privacy policy (draft) (`/privacy`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/search-and-discovery
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [search-empty.jpg](../web/search-and-discovery/search-empty.jpg) | Web, desktop (1440 px) | Search with no listings (`/properties`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [for-rent-empty.jpg](../web/search-and-discovery/for-rent-empty.jpg) | Web, desktop (1440 px) | Homes to rent, none yet (`/properties/for-rent`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/customer-accounts
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [overview.jpg](../web/customer-accounts/overview.jpg) | Web, desktop (1440 px) | Customer account overview (`/account`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [saved.jpg](../web/customer-accounts/saved.jpg) | Web, desktop (1440 px) | Saved homes and searches (`/account/saved`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [viewings.jpg](../web/customer-accounts/viewings.jpg) | Web, desktop (1440 px) | Customer viewings (`/account/viewings`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [payments.jpg](../web/customer-accounts/payments.jpg) | Web, desktop (1440 px) | Customer payments (`/account/payments`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [support.jpg](../web/customer-accounts/support.jpg) | Web, desktop (1440 px) | Customer support requests (`/account/support`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/property-sourcing
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [owner-form.jpg](../web/property-sourcing/owner-form.jpg) | Web, desktop (1440 px) | Owner enquiry form (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [pipeline-empty.jpg](../web/property-sourcing/pipeline-empty.jpg) | Web, desktop (1440 px) | Sourcing pipeline (`/sourcing`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [report-empty.jpg](../web/property-sourcing/report-empty.jpg) | Web, desktop (1440 px) | Sourcing report (`/sourcing/report`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/crm
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [agent-dashboard.jpg](../web/crm/agent-dashboard.jpg) | Web, desktop (1440 px) | Agent dashboard (`/agent`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [leads-empty.jpg](../web/crm/leads-empty.jpg) | Web, desktop (1440 px) | Leads (`/agent/leads`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [tasks-empty.jpg](../web/crm/tasks-empty.jpg) | Web, desktop (1440 px) | CRM tasks (`/agent/tasks`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [viewings-empty.jpg](../web/crm/viewings-empty.jpg) | Web, desktop (1440 px) | Agent viewings (`/agent/viewings`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [availability.jpg](../web/crm/availability.jpg) | Web, desktop (1440 px) | Agent time off (`/agent/availability`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [performance-empty.jpg](../web/crm/performance-empty.jpg) | Web, desktop (1440 px) | Agent performance with nothing to measure (`/agent/performance`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [listings-empty.jpg](../web/crm/listings-empty.jpg) | Web, desktop (1440 px) | Agent listings (`/agent/listings`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/cms
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [content-list.jpg](../web/cms/content-list.jpg) | Web, desktop (1440 px) | CMS content list (`/admin/cms`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/marketing
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [overview.jpg](../web/marketing/overview.jpg) | Web, desktop (1440 px) | Marketing command centre (`/marketing`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [campaigns-empty.jpg](../web/marketing/campaigns-empty.jpg) | Web, desktop (1440 px) | Campaigns (`/marketing/campaigns`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [pipeline-empty.jpg](../web/marketing/pipeline-empty.jpg) | Web, desktop (1440 px) | Campaign pipeline (`/marketing/pipeline`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [calendar-month.jpg](../web/marketing/calendar-month.jpg) | Web, desktop (1440 px) | Content calendar, month (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [calendar-week.jpg](../web/marketing/calendar-week.jpg) | Web, desktop (1440 px) | Content calendar, week (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [calendar-day.jpg](../web/marketing/calendar-day.jpg) | Web, desktop (1440 px) | Content calendar, day (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [tasks-empty.jpg](../web/marketing/tasks-empty.jpg) | Web, desktop (1440 px) | Marketing tasks (`/marketing/tasks`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [responsibilities-unstaffed.jpg](../web/marketing/responsibilities-unstaffed.jpg) | Web, desktop (1440 px) | The 13 responsibilities, nobody assigned (`/marketing/team`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [connections.jpg](../web/marketing/connections.jpg) | Web, desktop (1440 px) | Platform connections, none connected (`/marketing/connections`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [results-empty.jpg](../web/marketing/results-empty.jpg) | Web, desktop (1440 px) | Results with no activity (`/marketing/results`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [activity-empty.jpg](../web/marketing/activity-empty.jpg) | Web, desktop (1440 px) | Activity history (`/marketing/activity`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [plan-90-days.jpg](../web/marketing/plan-90-days.jpg) | Web, desktop (1440 px) | 90-day plan, month 1 (`/marketing/plan`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [assistant-not-configured.jpg](../web/marketing/assistant-not-configured.jpg) | Web, desktop (1440 px) | AI assistant, truthfully not set up (`/marketing/assistant`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [niches.jpg](../web/marketing/niches.jpg) | Web, desktop (1440 px) | Niches and what is known about each (`/marketing/niches`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [brand-rules.jpg](../web/marketing/brand-rules.jpg) | Web, desktop (1440 px) | Brand rules (`/marketing/brand`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [images-empty.jpg](../web/marketing/images-empty.jpg) | Web, desktop (1440 px) | Image library, empty (`/marketing/brand`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [calendar-list-empty.jpg](../web/marketing/calendar-list-empty.jpg) | Web, desktop (1440 px) | Content calendar, list (`/marketing/calendar`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [role-manual.jpg](../web/marketing/role-manual.jpg) | Web, desktop (1440 px) | Role manual for one responsibility (`/marketing/team`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [results-by-niche-empty.jpg](../web/marketing/results-by-niche-empty.jpg) | Web, desktop (1440 px) | Results by niche, source and response time, with no activity (`/marketing/results`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [connections-states.jpg](../web/marketing/connections-states.jpg) | Web, desktop (1440 px) | Connection state of every platform, none connected (`/marketing/connections`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [niche-detail.jpg](../web/marketing/niche-detail.jpg) | Web, desktop (1440 px) | One niche, with labelled statements and sources (`/marketing/niches`) | e21a142 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## web/administration
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [moderation-empty.jpg](../web/administration/moderation-empty.jpg) | Web, desktop (1440 px) | Listing moderation (`/admin/moderation`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [payments-empty.jpg](../web/administration/payments-empty.jpg) | Web, desktop (1440 px) | Payments (`/admin/payments`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [support-empty.jpg](../web/administration/support-empty.jpg) | Web, desktop (1440 px) | Support inbox (`/admin/support`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [erasure-empty.jpg](../web/administration/erasure-empty.jpg) | Web, desktop (1440 px) | Account erasure requests (`/admin/erasure`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [automation-rules.jpg](../web/administration/automation-rules.jpg) | Web, desktop (1440 px) | Automation rules (`/admin/automation`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs-never-run.jpg](../web/administration/jobs-never-run.jpg) | Web, desktop (1440 px) | Scheduled jobs before any has run (`/admin/jobs`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [automation-how-rules-run.jpg](../web/administration/automation-how-rules-run.jpg) | Web, desktop (1440 px) | How every automation rule runs (`/admin/automation`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs-how-they-run.jpg](../web/administration/jobs-how-they-run.jpg) | Web, desktop (1440 px) | How every scheduled job runs (`/admin/jobs`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## responsive/desktop
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [home.jpg](../responsive/desktop/home.jpg) | Web, desktop (1440 px) | Home page (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [search.jpg](../responsive/desktop/search.jpg) | Web, desktop (1440 px) | Search (`/properties`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [owner-form.jpg](../responsive/desktop/owner-form.jpg) | Web, desktop (1440 px) | Owner enquiry form (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [marketing-calendar.jpg](../responsive/desktop/marketing-calendar.jpg) | Web, desktop (1440 px) | Content calendar (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [connections.jpg](../responsive/desktop/connections.jpg) | Web, desktop (1440 px) | Platform connections (`/marketing/connections`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs.jpg](../responsive/desktop/jobs.jpg) | Web, desktop (1440 px) | Scheduled jobs (`/admin/jobs`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## responsive/tablet
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [home.jpg](../responsive/tablet/home.jpg) | Web, tablet (768 px) | Home page (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [search.jpg](../responsive/tablet/search.jpg) | Web, tablet (768 px) | Search (`/properties`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [owner-form.jpg](../responsive/tablet/owner-form.jpg) | Web, tablet (768 px) | Owner enquiry form (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [marketing-calendar.jpg](../responsive/tablet/marketing-calendar.jpg) | Web, tablet (768 px) | Content calendar (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [connections.jpg](../responsive/tablet/connections.jpg) | Web, tablet (768 px) | Platform connections (`/marketing/connections`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs.jpg](../responsive/tablet/jobs.jpg) | Web, tablet (768 px) | Scheduled jobs (`/admin/jobs`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [marketing-plan.jpg](../responsive/tablet/marketing-plan.jpg) | Web, tablet (768 px) | 90-day plan (`/marketing/plan`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [assistant.jpg](../responsive/tablet/assistant.jpg) | Web, tablet (768 px) | AI assistant (`/marketing/assistant`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## responsive/mobile
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [home.jpg](../responsive/mobile/home.jpg) | Web, mobile (390 px) | Home page (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [search.jpg](../responsive/mobile/search.jpg) | Web, mobile (390 px) | Search (`/properties`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [owner-form.jpg](../responsive/mobile/owner-form.jpg) | Web, mobile (390 px) | Owner enquiry form (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [marketing-calendar.jpg](../responsive/mobile/marketing-calendar.jpg) | Web, mobile (390 px) | Content calendar (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [connections.jpg](../responsive/mobile/connections.jpg) | Web, mobile (390 px) | Platform connections (`/marketing/connections`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs.jpg](../responsive/mobile/jobs.jpg) | Web, mobile (390 px) | Scheduled jobs (`/admin/jobs`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [marketing-plan.jpg](../responsive/mobile/marketing-plan.jpg) | Web, mobile (390 px) | 90-day plan (`/marketing/plan`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [assistant.jpg](../responsive/mobile/assistant.jpg) | Web, mobile (390 px) | AI assistant (`/marketing/assistant`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## accessibility
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [keyboard-skip-link.jpg](../accessibility/keyboard-skip-link.jpg) | Web, desktop (1440 px) | First Tab press shows the skip link (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [keyboard-focus.jpg](../accessibility/keyboard-focus.jpg) | Web, desktop (1440 px) | Visible keyboard focus (`/properties`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [form-errors.jpg](../accessibility/form-errors.jpg) | Web, desktop (1440 px) | Errors are written beside each field (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [dark-home.jpg](../accessibility/dark-home.jpg) | Web, desktop (1440 px) | Dark colours, home page (`/`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [dark-marketing.jpg](../accessibility/dark-marketing.jpg) | Web, desktop (1440 px) | Dark colours, command centre (`/marketing`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [text-200-percent.jpg](../accessibility/text-200-percent.jpg) | Web, desktop at 200% | Page at 200% zoom (`/list-your-property`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |

## workflows
| File | Platform | Screen (page) | Build | Commit | Date | Data | Status |
|---|---|---|---|---|---|---|---|
| [campaign-1-form.jpg](../workflows/campaign-1-form.jpg) | Web, desktop (1440 px) | Planning a campaign: the empty form (`/marketing/campaigns`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [post-1-form.jpg](../workflows/post-1-form.jpg) | Web, desktop (1440 px) | Planning a post: the platform is truthfully shown as not connected (`/marketing/calendar`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [jobs-run-by-hand.jpg](../workflows/jobs-run-by-hand.jpg) | Web, desktop (1440 px) | A job run by an administrator and recorded (`/admin/jobs`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [automation-paused.jpg](../workflows/automation-paused.jpg) | Web, desktop (1440 px) | All automation paused by an administrator (`/admin/automation`) | 98bb8e8 / 29bbbdf | `0bd6bd6` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [plan-1-load.jpg](../workflows/plan-1-load.jpg) | Web, desktop (1440 px) | Loading month 1 of the plan: what will be added (`/marketing/plan`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Empty test build | Rendered and checked |
| [plan-2-loaded.jpg](../workflows/plan-2-loaded.jpg) | Web, desktop (1440 px) | Month 1 loaded as drafts (`/marketing/plan`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Written plan, loaded as drafts | Rendered and checked |
| [plan-3-calendar.jpg](../workflows/plan-3-calendar.jpg) | Web, desktop (1440 px) | The drafts in the calendar, none approved (`/marketing/calendar`) | 279f7e6 / 301dc86 | `ec74fb1` + changes | 2026-12-29 | Written plan, loaded as drafts | Rendered and checked |

## Not captured
See the [folder overview](../README.md#what-is-missing-and-why).
