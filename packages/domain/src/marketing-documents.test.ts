import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MARKETING_RESPONSIBILITIES, NICHES, PLAN_BUDGET_SPLIT, PLAN_ITEMS, PLAN_MONTHS, PLAN_SOURCES, PLAN_WEEKS, ROLE_MANUAL, ACCOUNT_ROLE_POWERS, planMonthOf, type MarketingResponsibility } from './index';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const bullets = (xs: readonly string[]) => xs.map((x) => `- ${x}`).join('\n');
const DETAIL = { POSTS: 'Notes', LISTING: 'Listing needed', ARTICLE: 'Article brief', EMAIL: 'Email' };
const quote = (s: string) => s.split('\n').map((l) => `> ${l}`.trimEnd()).join('\n');
const MADE = 'Made from the code by `marketing-documents.test.ts`, so it always matches what the platform loads. Do not edit it by hand. To make it again, run `pnpm test` in `packages/domain` with `MARKETING_DOCS=1` set.';

function plan() {
  const posts = PLAN_ITEMS.flatMap((i) => i.posts);
  return `# The 90-day marketing plan

${MADE}

Thirteen weeks: ${posts.length} written posts, ${PLAN_ITEMS.filter((i) => i.kind === 'EMAIL').length} emails, ${PLAN_ITEMS.filter((i) => i.kind === 'ARTICLE').length} article briefs and ${PLAN_ITEMS.filter((i) => i.kind === 'LISTING').length} listing slots. A manager loads one month at a time in \`/marketing/plan\`. Everything arrives as a draft and needs the usual approval.

- **Listing slots hold no post.** No approved listing exists yet, so each one creates a task to choose a real listing.
- **Budget:** no amount is set. The marketing director decides it. Suggested split to discuss: ${PLAN_BUDGET_SPLIT.map((b) => `${b.share}% ${b.line.charAt(0).toLowerCase()}${b.line.slice(1)}`).join('; ')}.
- **Results:** nothing here is a forecast. The first four weeks give the baseline.
- **Times** are starting points for Nairobi, not findings. Change them once real results exist.
- **Facts** about tax, law and fees carry a source. Read the source again before publishing.
- **Everything else** is general guidance written with AI. It is marked “general guidance”, is not research, and states no market figure.

## Sources
${Object.values(PLAN_SOURCES).map((s) => `- [${s.title}](${s.url}), checked ${s.checkedOn}`).join('\n')}

${PLAN_MONTHS.map((m, n) => `# Month ${n + 1}: ${m.name}

**Goal:** ${m.goal}

**Message:** ${m.message}

| | |
|---|---|
| Main niches | ${m.primary.map((x) => NICHES[x].name).join(', ')} |
| Other niches | ${m.secondary.map((x) => NICHES[x].name).join(', ')} |
| Content pillars | ${m.pillars.join(', ')} |
| Search goal | ${m.seoGoal} |
| Lead goal | ${m.leadGoal} |
| Campaign code | \`${m.code}\` |

**What we measure**
${bullets(m.measures)}

**Needed first**
${bullets(m.needs)}

**Reviews**
${bullets(m.reviews)}

${[...new Set(PLAN_ITEMS.filter((i) => planMonthOf(i.week).key === m.key).map((i) => i.week))].map((w) => `## Week ${w}: ${PLAN_WEEKS[w - 1]!.theme}

${PLAN_WEEKS[w - 1]!.objective}

${PLAN_ITEMS.filter((i) => i.week === w).map((i) => `### ${DAYS[i.day % 7]}: ${i.title}
${NICHES[i.niche].name}. Links to \`${i.link}\`.

${i.posts.map((p) => `**${p.platform} (${p.format.toLowerCase().replaceAll('_', ' ')}), ${p.time}**

${quote(p.text)}
${brief(p.brief)}`).join('\n\n')}${i.detail ? `${i.posts.length ? '\n\n' : ''}**${DETAIL[i.kind]}** (for the ${MARKETING_RESPONSIBILITIES[i.role].title})\n\n${quote(i.detail)}${i.kind === 'EMAIL' ? `\n\n${basis(i.sources)}` : ''}` : ''}`).join('\n\n')}`).join('\n\n')}`).join('\n\n')}
`;
}
const basis = (sources: { title: string; url: string | null }[]) => `- **basis:** ${sources.length ? `sourced: ${sources.map((x) => `[${x.title}](${x.url})`).join(' / ')}` : 'general guidance, no source needed unless a fact is added'}`;
function brief(b: (typeof PLAN_ITEMS)[number]['posts'][number]['brief']) {
  return Object.entries(b).filter(([k, v]) => k !== 'sources' && v && (!Array.isArray(v) || v.length)).map(([k, v]) => `- **${k.replace(/([A-Z])/g, ' $1').toLowerCase()}:** ${Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : `[${x.title}](${x.url})`)).join(' / ') : String(v)}`).concat(basis(b.sources)).join('\n');
}

function manual() {
  const name = (r: MarketingResponsibility | 'PLATFORM_ADMIN' | null) => (r === null ? 'The business owner' : r === 'PLATFORM_ADMIN' ? 'A platform administrator' : MARKETING_RESPONSIBILITIES[r].title);
  return `# Marketing role manual

${MADE}

All thirteen responsibilities start as **"Nobody assigned"**. A manager assigns real people in \`/marketing/team\`. One person may hold several.

Permissions come from the person's account role, never from this manual:
${Object.entries(ACCOUNT_ROLE_POWERS).map(([k, v]) => `\n**${k === 'MARKETING_MANAGER' ? 'Marketing Manager' : 'Marketing Specialist'}**\n${bullets(v)}`).join('\n')}

${(Object.keys(ROLE_MANUAL) as MarketingResponsibility[]).map((r) => { const m = ROLE_MANUAL[r]; return `## ${name(r)}
${m.purpose}

| | |
|---|---|
| Reports to | ${name(m.reportsTo)} |
| Raises problems with | ${name(m.escalatesTo)} |
| Account role | ${m.accountRole === 'MARKETING_MANAGER' ? 'Marketing Manager' : 'Marketing Specialist'} |
| May approve | ${m.mayApprove.join(', ') || 'Nothing'} |
| Skills | ${m.skills.join(', ')} |
| Hands over | ${m.deliverables.join(', ')} |

**Duties**
${bullets(m.duties)}

**How the work is judged**
${bullets(m.measures)}

**Ready-made tasks**
${m.templates.map((t) => `- **${t.title}** (${t.dueInDays} days). ${t.notes} Hand over: ${t.deliverable}.`).join('\n')}`; }).join('\n\n')}
`;
}

describe('marketing documents', () => {
  it('cover every post of the plan and every responsibility, with no gaps', () => {
    const p = plan(); const m = manual();
    for (const i of PLAN_ITEMS) for (const x of i.posts) expect(p).toContain(quote(x.text));
    expect(m.match(/^## /gm)).toHaveLength(13);
    for (const text of [p, m]) expect(text).not.toMatch(/undefined|\[object Object\]|NaN/);
    if (!process.env.MARKETING_DOCS) return;
    const dir = join(__dirname, '../../../documentation/marketing');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '90-day-plan.md'), p);
    writeFileSync(join(dir, 'role-manual.md'), m);
  });
});
