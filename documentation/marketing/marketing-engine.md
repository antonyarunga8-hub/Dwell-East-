# Marketing engine

How planning, niches, content, the calendar and the AI assistant fit together. It is all part of the existing `/marketing` workspace and uses the same leads, listings and CMS.

| Part | Page | Rules live in | Service |
|---|---|---|---|
| 90-day plan | `/marketing/plan` | `packages/domain/src/marketing-plan.ts`, `marketing-plan-weeks.ts` | `marketing-plan.ts` |
| Niches | `/marketing/niches` | `marketing-niches.ts` | `marketing-niches.ts` |
| Calendar and posts | `/marketing/calendar` | `marketing-content.ts` | `marketing-department.ts` |
| Brand rules and images | `/marketing/brand` | `marketing-content.ts` | `marketing-content.ts` |
| AI assistant | `/marketing/assistant` | `marketing-ai.ts` | `marketing-ai.ts`, `server/integrations/ai.ts` |
| Roles and team tasks | `/marketing/team`, `/marketing/tasks` | `marketing-roles.ts` | `marketing-department.ts` |

The full plan is in [90-day-plan.md](90-day-plan.md) and the roles in [role-manual.md](role-manual.md).

## The daily and weekly routine
1. **Before a month starts:** the marketing manager loads it in the 90-day plan. Drafts, tasks and emails appear.
2. **Every morning:** open the overview. Clear what waits for approval, then what is late or failed.
3. **For each post:** add the image or video, read it again, send it for review. Someone else approves it.
4. **Fridays:** open the listing task and choose a live listing with "Promote a listing". The caption is built from the listing's own details. With no suitable listing, skip the post.
5. **When a post is due:** with no platform connected, a person posts it by hand and records its link. Only then does it count as published.
6. **Mondays:** look at results by niche, source and response time, and move work that slipped.

## Niches
- There are 27. All begin as "not researched".
- Every starting statement was written with AI and is marked as unchecked until someone edits it.
- Each statement is labelled: verified fact, provided by our team, AI suggestion, research idea to test, or missing information. A verified fact needs evidence with a source, date and quality, and weak evidence alone is not enough.
- "Our own records" counts leads, listings and searches from the platform. It never estimates a market size. Finding nothing does not count as research.
- A lead's customer type is set by an agent. The lead page suggests types from the homes the person asked about.

## Post states
Draft, AI-generated, awaiting review, changes requested, approved, scheduled, publishing, published, failed, cancelled, archived. "Scheduled" is shown only when a connected platform will publish the post by itself. Every edit is kept as an earlier version, and editing an approved post sends it back for approval.

The calendar warns about clashes: two posts on one platform close together, a post due before the one it depends on, and a review that is late. The suggested times are starting points, not findings.

## The AI assistant
**It is off, and has never called a real provider.** It has been tested with a fake provider only.

- **It writes suggestions.** It has no tools. It cannot publish, send, spend, assign or read anything by itself.
- **What it is sent:** the brand rules, the niche record, and the campaign, listing or results the task needs. Email addresses and Kenyan phone numbers are removed. It never gets lead names or messages. People are asked not to type customer details, but the platform cannot catch every name typed by hand.
- **What comes back** must fit a fixed form, or it is thrown away. A "verified fact" that points to no material we supplied, or only to the request or to our own niche notes, is shown as an idea to test. Claims such as guaranteed returns raise a warning.
- **Using a suggestion** is a person's action with that person's own permissions: save a draft, create a task, or (administrators only) switch an existing rule. A draft then goes through normal approval.
- **Text inside records is treated as material, not instructions,** so a listing or note cannot give the assistant orders. This lowers the risk; approval by a person is what stops a bad result.
- **Costs:** the most a request could cost is held before it starts, against a monthly limit that begins at zero. If a second model answers, both attempts are counted. If the provider does not answer, the whole amount is counted, because it may still be charged. Requests are never repeated without a person asking. Each person has 20 requests a day. The cost shown is worked out from the token prices in the code, so compare it with the provider's bill.
- **Records:** each request keeps its prompt version, model, sources, warnings, tokens and cost. The words are removed after 90 days (adjustable). Totals stay.
- **When it fails,** the reason is shown and nothing else in marketing stops working. The person can try again.

### Switching it on
1. Approve the cost and the provider's data terms. The default model, Claude Opus 5.6, needs Anthropic to keep requests for 30 days.
2. Set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in the host's secret store.
3. Restart, then open `/marketing/assistant`, Settings. Press Test connection. Read the provider's data terms and tick the approval; the platform records who approved and for which provider and model, and changing either switches the assistant off. Then set a monthly limit and switch it on.

A different provider with an OpenAI-style address can be used with `AI_PROVIDER=compatible`. If a request is declined by the first model, Anthropic's own fallback may answer with another of its models; the run records which one answered.

## Not built
- Creating images. AI-made images can be recorded in the library, must be labelled, and can never be used for a listing.
- Writing a full article in the CMS. The assistant writes the article plan; a person writes the page.
- Automatic publishing to TikTok, YouTube, X and WhatsApp Channels.
- Best posting times worked out from our own results. There are no results yet.
