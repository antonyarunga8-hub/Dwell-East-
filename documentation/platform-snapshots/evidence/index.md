# Snapshot index

68 snapshots. The same facts apply to every one, so they are stated once:

| | |
|---|---|
| Captured | 2026-12-29 |
| Environment | **Local test build** (`next build` and `next start` on a Windows PC). Not staging and not production: neither exists yet |
| Source | Commit `0bd6bd6` plus work that was not committed when the pictures were taken. Web source tree `98bb8e89a3d56d709038f2fdd8b5d05e07a4c831`, packages tree `29bbbdfcbf975cd1b21acd64f5f32a11d36f7ab9` |
| Data | Empty platform: no listings, customers, leads, campaigns or payments. Staff and customer pages use test sign-ins |
| Verification | **Rendered and checked by script:** the page answered 200, finished loading, showed no error and logged none, and contained no test listing. This proves the page displays; what each feature is proven to do is in `IMPLEMENTATION_REGISTER.md` |

To confirm that a commit contains exactly this source, compare `git rev-parse <commit>:apps/web/src` and `git rev-parse <commit>:packages` with the two trees above.

## web/public-marketplace
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [home.jpg](../web/public-marketplace/home.jpg) | Web, desktop (1440 px) | Home page with no listings yet | `/` |
| [neighbourhoods.jpg](../web/public-marketplace/neighbourhoods.jpg) | Web, desktop (1440 px) | Neighbourhoods | `/neighbourhoods` |
| [for-agents.jpg](../web/public-marketplace/for-agents.jpg) | Web, desktop (1440 px) | Information for agents | `/for-agents` |
| [support.jpg](../web/public-marketplace/support.jpg) | Web, desktop (1440 px) | Support | `/support` |
| [privacy.jpg](../web/public-marketplace/privacy.jpg) | Web, desktop (1440 px) | Privacy policy (draft) | `/privacy` |

## web/search-and-discovery
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [search-empty.jpg](../web/search-and-discovery/search-empty.jpg) | Web, desktop (1440 px) | Search with no listings | `/properties` |
| [for-rent-empty.jpg](../web/search-and-discovery/for-rent-empty.jpg) | Web, desktop (1440 px) | Homes to rent, none yet | `/properties/for-rent` |

## web/customer-accounts
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [overview.jpg](../web/customer-accounts/overview.jpg) | Web, desktop (1440 px) | Customer account overview | `/account` |
| [saved.jpg](../web/customer-accounts/saved.jpg) | Web, desktop (1440 px) | Saved homes and searches | `/account/saved` |
| [viewings.jpg](../web/customer-accounts/viewings.jpg) | Web, desktop (1440 px) | Customer viewings | `/account/viewings` |
| [payments.jpg](../web/customer-accounts/payments.jpg) | Web, desktop (1440 px) | Customer payments | `/account/payments` |
| [support.jpg](../web/customer-accounts/support.jpg) | Web, desktop (1440 px) | Customer support requests | `/account/support` |

## web/property-sourcing
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [owner-form.jpg](../web/property-sourcing/owner-form.jpg) | Web, desktop (1440 px) | Owner enquiry form | `/list-your-property` |
| [pipeline-empty.jpg](../web/property-sourcing/pipeline-empty.jpg) | Web, desktop (1440 px) | Sourcing pipeline | `/sourcing` |
| [report-empty.jpg](../web/property-sourcing/report-empty.jpg) | Web, desktop (1440 px) | Sourcing report | `/sourcing/report` |

## web/crm
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [agent-dashboard.jpg](../web/crm/agent-dashboard.jpg) | Web, desktop (1440 px) | Agent dashboard | `/agent` |
| [leads-empty.jpg](../web/crm/leads-empty.jpg) | Web, desktop (1440 px) | Leads | `/agent/leads` |
| [tasks-empty.jpg](../web/crm/tasks-empty.jpg) | Web, desktop (1440 px) | CRM tasks | `/agent/tasks` |
| [viewings-empty.jpg](../web/crm/viewings-empty.jpg) | Web, desktop (1440 px) | Agent viewings | `/agent/viewings` |
| [availability.jpg](../web/crm/availability.jpg) | Web, desktop (1440 px) | Agent time off | `/agent/availability` |
| [performance-empty.jpg](../web/crm/performance-empty.jpg) | Web, desktop (1440 px) | Agent performance with nothing to measure | `/agent/performance` |
| [listings-empty.jpg](../web/crm/listings-empty.jpg) | Web, desktop (1440 px) | Agent listings | `/agent/listings` |

## web/cms
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [content-list.jpg](../web/cms/content-list.jpg) | Web, desktop (1440 px) | CMS content list | `/admin/cms` |

## web/marketing
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [overview.jpg](../web/marketing/overview.jpg) | Web, desktop (1440 px) | Marketing command centre | `/marketing` |
| [campaigns-empty.jpg](../web/marketing/campaigns-empty.jpg) | Web, desktop (1440 px) | Campaigns | `/marketing/campaigns` |
| [pipeline-empty.jpg](../web/marketing/pipeline-empty.jpg) | Web, desktop (1440 px) | Campaign pipeline | `/marketing/pipeline` |
| [calendar-month.jpg](../web/marketing/calendar-month.jpg) | Web, desktop (1440 px) | Content calendar, month | `/marketing/calendar` |
| [calendar-week.jpg](../web/marketing/calendar-week.jpg) | Web, desktop (1440 px) | Content calendar, week | `/marketing/calendar` |
| [calendar-day.jpg](../web/marketing/calendar-day.jpg) | Web, desktop (1440 px) | Content calendar, day | `/marketing/calendar` |
| [tasks-empty.jpg](../web/marketing/tasks-empty.jpg) | Web, desktop (1440 px) | Marketing tasks | `/marketing/tasks` |
| [responsibilities-unstaffed.jpg](../web/marketing/responsibilities-unstaffed.jpg) | Web, desktop (1440 px) | The 13 responsibilities, nobody assigned | `/marketing/team` |
| [connections.jpg](../web/marketing/connections.jpg) | Web, desktop (1440 px) | Platform connections, none connected | `/marketing/connections` |
| [results-empty.jpg](../web/marketing/results-empty.jpg) | Web, desktop (1440 px) | Results with no activity | `/marketing/results` |
| [activity-empty.jpg](../web/marketing/activity-empty.jpg) | Web, desktop (1440 px) | Activity history | `/marketing/activity` |

## web/administration
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [moderation-empty.jpg](../web/administration/moderation-empty.jpg) | Web, desktop (1440 px) | Listing moderation | `/admin/moderation` |
| [payments-empty.jpg](../web/administration/payments-empty.jpg) | Web, desktop (1440 px) | Payments | `/admin/payments` |
| [support-empty.jpg](../web/administration/support-empty.jpg) | Web, desktop (1440 px) | Support inbox | `/admin/support` |
| [erasure-empty.jpg](../web/administration/erasure-empty.jpg) | Web, desktop (1440 px) | Account erasure requests | `/admin/erasure` |
| [automation-rules.jpg](../web/administration/automation-rules.jpg) | Web, desktop (1440 px) | Automation rules | `/admin/automation` |
| [jobs-never-run.jpg](../web/administration/jobs-never-run.jpg) | Web, desktop (1440 px) | Scheduled jobs before any has run | `/admin/jobs` |

## responsive/desktop
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [home.jpg](../responsive/desktop/home.jpg) | Web, desktop (1440 px) | Home page | `/` |
| [search.jpg](../responsive/desktop/search.jpg) | Web, desktop (1440 px) | Search | `/properties` |
| [owner-form.jpg](../responsive/desktop/owner-form.jpg) | Web, desktop (1440 px) | Owner enquiry form | `/list-your-property` |
| [marketing-calendar.jpg](../responsive/desktop/marketing-calendar.jpg) | Web, desktop (1440 px) | Content calendar | `/marketing/calendar` |
| [connections.jpg](../responsive/desktop/connections.jpg) | Web, desktop (1440 px) | Platform connections | `/marketing/connections` |
| [jobs.jpg](../responsive/desktop/jobs.jpg) | Web, desktop (1440 px) | Scheduled jobs | `/admin/jobs` |

## responsive/tablet
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [home.jpg](../responsive/tablet/home.jpg) | Web, tablet (768 px) | Home page | `/` |
| [search.jpg](../responsive/tablet/search.jpg) | Web, tablet (768 px) | Search | `/properties` |
| [owner-form.jpg](../responsive/tablet/owner-form.jpg) | Web, tablet (768 px) | Owner enquiry form | `/list-your-property` |
| [marketing-calendar.jpg](../responsive/tablet/marketing-calendar.jpg) | Web, tablet (768 px) | Content calendar | `/marketing/calendar` |
| [connections.jpg](../responsive/tablet/connections.jpg) | Web, tablet (768 px) | Platform connections | `/marketing/connections` |
| [jobs.jpg](../responsive/tablet/jobs.jpg) | Web, tablet (768 px) | Scheduled jobs | `/admin/jobs` |

## responsive/mobile
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [home.jpg](../responsive/mobile/home.jpg) | Web, mobile (390 px) | Home page | `/` |
| [search.jpg](../responsive/mobile/search.jpg) | Web, mobile (390 px) | Search | `/properties` |
| [owner-form.jpg](../responsive/mobile/owner-form.jpg) | Web, mobile (390 px) | Owner enquiry form | `/list-your-property` |
| [marketing-calendar.jpg](../responsive/mobile/marketing-calendar.jpg) | Web, mobile (390 px) | Content calendar | `/marketing/calendar` |
| [connections.jpg](../responsive/mobile/connections.jpg) | Web, mobile (390 px) | Platform connections | `/marketing/connections` |
| [jobs.jpg](../responsive/mobile/jobs.jpg) | Web, mobile (390 px) | Scheduled jobs | `/admin/jobs` |

## accessibility
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [keyboard-skip-link.jpg](../accessibility/keyboard-skip-link.jpg) | Web, desktop (1440 px) | First Tab press shows the skip link | `/` |
| [keyboard-focus.jpg](../accessibility/keyboard-focus.jpg) | Web, desktop (1440 px) | Visible keyboard focus | `/properties` |
| [form-errors.jpg](../accessibility/form-errors.jpg) | Web, desktop (1440 px) | Errors are written beside each field | `/list-your-property` |
| [dark-home.jpg](../accessibility/dark-home.jpg) | Web, desktop (1440 px) | Dark colours, home page | `/` |
| [dark-marketing.jpg](../accessibility/dark-marketing.jpg) | Web, desktop (1440 px) | Dark colours, command centre | `/marketing` |
| [text-200-percent.jpg](../accessibility/text-200-percent.jpg) | Web, desktop at 200% | Page at 200% zoom | `/list-your-property` |

## workflows
| File | Platform | Screen or workflow | Page |
|---|---|---|---|
| [campaign-1-form.jpg](../workflows/campaign-1-form.jpg) | Web, desktop (1440 px) | Planning a campaign: the empty form | `/marketing/campaigns` |
| [post-1-form.jpg](../workflows/post-1-form.jpg) | Web, desktop (1440 px) | Planning a post: the platform is truthfully shown as not connected | `/marketing/calendar` |
| [jobs-run-by-hand.jpg](../workflows/jobs-run-by-hand.jpg) | Web, desktop (1440 px) | A job run by an administrator and recorded | `/admin/jobs` |
| [automation-paused.jpg](../workflows/automation-paused.jpg) | Web, desktop (1440 px) | All automation paused by an administrator | `/admin/automation` |

## Not captured
See the [folder overview](../README.md#what-is-missing-and-why).
