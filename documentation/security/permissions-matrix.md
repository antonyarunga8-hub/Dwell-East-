# Permissions matrix

Generated from `packages/permissions/src/index.ts`. Every check runs **on the server** in the services. Hiding UI is never a control. Resource policies narrow `:own` / `:agency` / `:any` scopes further. For example, an agent can only see leads they own, and an agency admin only sees records belonging to their agency.

| Permission | Customer | Agent | Agency Admin | Content Editor | Content Publisher | Sourcing Officer | Sourcing Manager | Marketing Specialist | Marketing Manager | Platform Admin | Super Admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `property:create` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `property:update:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `property:update:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `property:update:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `property:moderate` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `property:feature` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `property:status:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `property:status:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `property:status:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `lead:read:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `lead:read:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `lead:read:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `lead:update:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `lead:update:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `lead:update:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `lead:assign:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `lead:assign:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `lead:export` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `crm:configure` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `task:manage:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `task:manage:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `viewing:manage:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `viewing:manage:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `viewing:manage:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `favourite:manage:self` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `enquiry:create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `viewing:request` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `payment:initiate` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `profile:manage:self` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `agency:create` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `agency:manage:own` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `agency:members:manage` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `agency:approve` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `agency:reports` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `cms:edit` |  |  |  | ✓ | ✓ |  |  | ✓ | ✓ | ✓ | ✓ |
| `cms:review` |  |  |  |  | ✓ |  |  |  | ✓ | ✓ | ✓ |
| `cms:publish` |  |  |  |  | ✓ |  |  |  | ✓ | ✓ | ✓ |
| `cms:media` |  |  |  | ✓ | ✓ |  |  | ✓ | ✓ | ✓ | ✓ |
| `cms:redirects` |  |  |  |  | ✓ |  |  |  | ✓ | ✓ | ✓ |
| `cms:settings` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `user:read` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `user:manage` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `role:assign` |  |  |  |  |  |  |  |  |  |  | ✓ |
| `payment:read:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `payment:reconcile` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `audit:read` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `reports:platform` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `notification:monitor` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `settings:manage` |  |  |  |  |  |  |  |  |  |  | ✓ |
| `support:manage` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |
| `integrations:manage` |  |  |  |  |  |  |  |  |  |  | ✓ |
| `commission:read:own` |  | ✓ | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `commission:manage:agency` |  |  | ✓ |  |  |  |  |  |  | ✓ | ✓ |
| `sourcing:work` |  |  |  |  |  | ✓ | ✓ |  |  | ✓ | ✓ |
| `sourcing:read:any` |  |  |  |  |  |  | ✓ |  |  | ✓ | ✓ |
| `sourcing:assign` |  |  |  |  |  |  | ✓ |  |  | ✓ | ✓ |
| `sourcing:approve` |  |  |  |  |  |  | ✓ |  |  | ✓ | ✓ |
| `marketing:work` |  |  |  |  |  |  |  | ✓ | ✓ | ✓ | ✓ |
| `marketing:report` |  |  |  |  |  |  |  | ✓ | ✓ | ✓ | ✓ |
| `marketing:approve` |  |  |  |  |  |  |  |  | ✓ | ✓ | ✓ |
| `ai:use` |  |  |  |  |  |  |  | ✓ | ✓ | ✓ | ✓ |
| `ai:configure` |  |  |  |  |  |  |  |  |  |  | ✓ |
| `commission:manage:any` |  |  |  |  |  |  |  |  |  | ✓ | ✓ |

## Resource-level rules (enforced in `packages/permissions` policies and covered by tests)
- **Properties:** agents edit or change status only on listings they own. Agency admins can do this for their agency's listings. Only platform admins can approve or reject (moderate). An agent can never publish their own listing.
- **Leads, tasks and viewings:** visible to the owner agent, the owner's agency (with `:agency`) and platform admins. Anyone else gets `404`, so the record's existence is not revealed.
- **Customers:** see only their own enquiries, viewings and payments. They only see CRM activities marked `customerVisible`. Lead scores and routing data are never exposed to them.
- **CMS:** editors draft. Only publishers approve, schedule, publish or archive. Every action is recorded in revisions and the audit log.
- **Payments:** customers can initiate payments and view their own. Full records and raw events need `payment:read:any`. Only `payment:reconcile` may resolve RECONCILIATION_REQUIRED.
- **Roles:** `SUPER_ADMIN` (`role:assign`) can grant any role. Platform admins (`user:manage`) can grant every role except the two administrator roles. Users cannot change their own roles.
- **Sourcing:** officers see only opportunities they sourced or were assigned; managers see all. Nobody approves an opportunity they sourced or verified.
- **Marketing:** specialists plan and submit; managers approve. Nobody approves their own work. Super admins (`settings:manage`) are exempt from the separation-of-duties rule, and the audit log records it.
- **Marketing department:** specialists and managers read everything and move campaigns through the pipeline. Only managers assign responsibilities and test connections. A task can be changed by its assignee, its creator or a manager.
- **AI assistant:** `ai:use` lets a person ask; they see only their own answers. Using a suggestion runs with that person's own permissions, so the assistant never adds any. Only super admins (`ai:configure`) can switch it on, set limits or test it. Suggested rule changes also need `crm:configure`.
- **Niches and brand:** the marketing team adds evidence. Managers decide which niches are active, change brand rules, approve images and load the plan.
- **Automation and jobs:** only holders of `crm:configure` (platform and super admins) can pause automation, retry a step, or see and run scheduled jobs.
- **Commission:** agents read their own. Agency admins manage their agency's. The person who recorded a commission cannot approve it.
