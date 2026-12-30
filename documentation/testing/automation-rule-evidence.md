# Automation rule evidence

Written by `automation-rules.test.ts` only when every rule passes. To make it again, run this in `apps/web` with `RULE_EVIDENCE=1` set: `pnpm vitest run src/server/__tests__/automation-rules.test.ts`.

What this proves: each rule was run alone against synthetic records in the in-memory store. What it does not prove: delivery by email, WhatsApp or push. Those channels had no provider in the test and were recorded as skipped.

- **Runs**: the trigger produced every action, for the right person, with a log entry for each step.
- **Repeat**: the same event a second time added nothing.
- **Recovers**: after a failed write, the outbox finished it without duplicates.
- **Gives up**: a lasting failure stopped at the limit, was marked failed, and an administrator’s retry worked.
- **Off**: a disabled rule, or one whose condition was not met, did nothing.

| # | Rule | Trigger | Actions | Runs | Repeat | Recovers | Gives up | Off |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Notify agent when a lead is assigned<br>`rule_notify_agent_new_lead` | `lead.assigned` | Notify the assigned agent (IN_APP, EMAIL, WHATSAPP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 2 | Create first-contact task for new leads<br>`rule_first_contact_task` | `lead.assigned` | Create the CRM task “Make first contact” for the assigned agent | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 3 | Notify agent of viewing requests<br>`rule_viewing_requested` | `viewing.requested` | Notify the assigned agent (IN_APP, EMAIL, WHATSAPP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 4 | Confirm viewing with customer and schedule reminder<br>`rule_viewing_confirmed` | `viewing.confirmed` | Notify the customer (IN_APP, EMAIL, WHATSAPP, PUSH)<br>Create the CRM task “Prepare for viewing” for the assigned agent | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 5 | Viewing reminder<br>`rule_viewing_reminder` | `viewing.reminder_due` | Notify the customer (IN_APP, WHATSAPP, PUSH)<br>Notify the assigned agent (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 6 | Follow up after a completed viewing<br>`rule_viewing_completed_follow_up` | `viewing.completed` | Create the CRM task “Follow up after viewing” for the assigned agent | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 7 | Alert agency admins about unhandled leads<br>`rule_lead_escalated` | `lead.escalated` | Notify agency admins (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 8 | Payment initiated notice<br>`rule_payment_initiated` | `payment.initiated` | Notify the customer (IN_APP) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 9 | Payment confirmation<br>`rule_payment_confirmed` | `payment.confirmed` | Notify the customer (IN_APP, EMAIL, WHATSAPP, PUSH)<br>Notify the assigned agent (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 5 | Pass |
| 10 | Flag payments needing reconciliation<br>`rule_payment_reconciliation` | `payment.reconciliation_required` | Notify platform admins (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 11 | Listing approved<br>`rule_listing_approved` | `property.approved` | Notify the assigned agent (IN_APP, EMAIL, WHATSAPP) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 12 | Listing rejected<br>`rule_listing_rejected` | `property.rejected` | Notify the assigned agent (IN_APP, EMAIL, WHATSAPP) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 13 | New owner enquiry<br>`rule_sourcing_received` | `sourcing.received` | Notify sourcing managers (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 14 | Property opportunity assigned<br>`rule_sourcing_assigned` | `sourcing.assigned` | Notify the person concerned (IN_APP, EMAIL, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 15 | Sourcing follow-up due<br>`rule_sourcing_follow_up` | `sourcing.follow_up_due` | Notify the person concerned (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 16 | Property opportunity needs a decision<br>`rule_sourcing_submitted` | `sourcing.submitted` | Notify sourcing managers (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 17 | Property opportunity decided<br>`rule_sourcing_decided` | `sourcing.decided` | Notify the person concerned (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 18 | Marketing work needs approval<br>`rule_marketing_review` | `marketing.review_requested` | Notify marketing managers (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 19 | Social post due for publishing<br>`rule_marketing_post_due` | `marketing.post_due` | Notify the person concerned (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 20 | New homes for a saved search<br>`rule_search_alert` | `search.alert` | Notify the person concerned (IN_APP, EMAIL, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 21 | Support replied<br>`rule_support_replied` | `support.replied` | Notify the person concerned (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 22 | Answer viewing requests<br>`rule_viewing_request_task` | `viewing.requested` | Create the CRM task “Confirm or move the requested viewing” for the assigned agent<br>Notify the customer (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 23 | Remind the agent about an unanswered lead<br>`rule_unanswered_lead_reminder` | `lead.escalated` | Notify the assigned agent (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 24 | Plan promotion for an approved listing<br>`rule_property_marketing` | `property.approved` | Create the marketing task “Decide how to promote “{name}”” | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 25 | Prepare a landing page for a new campaign<br>`rule_campaign_landing_page` | `marketing.campaign_created` when `wantsLandingPage` eq `true` | Create an empty landing page draft<br>Create the marketing task “Write the landing page for “{name}”” | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 26 | Post approved and scheduled<br>`rule_marketing_post_approved` | `marketing.post_approved` | Notify the person concerned (IN_APP) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 27 | A post could not be published<br>`rule_marketing_post_failed` | `marketing.post_failed` | Notify the person concerned (IN_APP, EMAIL, PUSH)<br>Notify marketing managers (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 28 | Marketing task assigned<br>`rule_marketing_task_assigned` | `marketing.task_assigned` | Notify the person concerned (IN_APP, PUSH) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 29 | Report on a finished campaign<br>`rule_campaign_completed` | `marketing.campaign_completed` | Save the campaign’s figures as a report<br>Create the marketing task “Review the results of “{name}”” | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 30 | Confirm a change to marketing consent<br>`rule_marketing_consent` | `user.marketing_consent_changed` | Notify the person concerned (IN_APP) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
| 31 | A scheduled job failed or stopped<br>`rule_job_failed` | `job.failed` | Notify platform admins (IN_APP, EMAIL) | Pass | Pass | Pass, on attempt 2 | Pass, after 3 | Pass |
