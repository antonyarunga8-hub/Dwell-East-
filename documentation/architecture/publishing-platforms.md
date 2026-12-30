# Publishing platforms

What each platform needs and how the platform is supported here. Platform rules were read on 2026-12-29; **check the linked page again before connecting**, because they change. No real account has ever been connected.

`/marketing/connections` shows the state of each: not connected, waiting for a test, connected, permissions incomplete, access expired, temporarily unavailable, error, or by hand. "Connected" appears only after the platform itself answered.

| Platform | Here today | Account and permission | Access and renewal | What we can send | Limits and restrictions |
|---|---|---|---|---|---|
| Facebook Page | Automatic publishing built, not proven live | A Page and a Meta app. Meta must review the app's Page publishing permissions | Long-lived Page token in the secret store. If Meta refuses it, the state becomes "access expired" | Text and link, or one image | Meta decides the rate per app and Page |
| Instagram | Automatic publishing built, not proven live | A professional account linked to the Page. Facebook Login needs `instagram_basic`, `instagram_content_publish` and `pages_read_engagement` | Same token | One JPEG with a caption. Carousels and reels are posted by hand | Meta's pages disagree: the [reference](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit) says 50 posts in 24 hours, [a guide](https://developers.facebook.com/docs/instagram-platform/content-publishing/) says 100. Our plan needs about one a day |
| LinkedIn Page | Automatic publishing built, not proven live | [`w_organization_social`](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-11), held by an administrator or content admin of the Page | [Tokens last 60 days](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow). Renewal without signing in is only for some partners, so plan to replace it by hand | Text and a link | Requests over the limit are refused; LinkedIn shows the limit in its developer portal |
| TikTok | By hand | `video.publish` and an audit by TikTok | Not used | Video, posted by a person | [Until the audit passes, posts are visible only to the account itself](https://developers.tiktok.com/docs/en/content-sharing-guidelines), so automatic posting would look published when it is not |
| YouTube | Reads totals; videos are uploaded by hand | API key for totals. Uploading would need the channel owner's sign-in | Key does not expire | — | [Default of 100 uploads a day](https://developers.google.com/youtube/v3/docs/videos/insert). Google's pages disagree on whether uploads from new projects are kept private |
| WhatsApp Business | Service messages to people who opted in (built, never sent). Channel updates by hand | Meta Business account, verified number, approved templates | System-user token in the secret store | Approved templates only | [New-contact limit is set per business](https://developers.facebook.com/documentation/business-messaging/whatsapp/changelog) and grows with use. Marketing messages also need the person's consent under Kenyan law |
| Email | Built with Resend, never sent | Provider account and a verified sending domain | API key | Newsletter to people who opted in | One-click unsubscribe. Set by the provider's plan |

## The same for every automatic post
- **Before sending:** the post must be approved, its images must have a usable record, and the platform's media rules are checked.
- **Once only:** a post is claimed before it is sent. A clear refusal is tried 3 times. A refused key or missing permission is not tried again. If the result is unclear, it is marked failed and a person checks, because sending again could publish twice.
- **Proof:** the platform's post id and link are stored with each attempt. A post published by hand needs its live link.
- **Figures** come only from the platform's own answer. Post-level figures are not collected yet.
- **Webhooks:** only WhatsApp delivery status has one, with its signature checked. The others are read when needed.
