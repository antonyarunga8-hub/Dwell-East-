import type { CampaignObjective, MarketingChannel, SocialPlatform } from './marketing';
import { DEFAULT_BRAND, STARTING_TIMES, type ContentBrief, type ContentFormat, type ContentSource } from './marketing-content';
import type { CampaignType, MarketingResponsibility } from './marketing-department';
import { NICHES, type NicheId } from './marketing-niches';
import { PLAN_WEEKS } from './marketing-plan-weeks';

/**
 * A ready-to-use 90-day plan: 13 weeks from a Monday. Loading it makes DRAFTS only. Every campaign, post, email and
 * budget still needs approval, and listing posts wait for a real listing.
 */
export const PLAN_DAYS = 90;
/** Rates and rules can change. Each source was found and checked by web search on this date. Open it and read it again before publishing. */
export const PLAN_SOURCES = {
  RENTAL_TAX: { title: 'KRA: Monthly Rental Income brochure 2026', url: 'https://www.kra.go.ke/images/publications/MRI-Brochure-2026_compressed.pdf', checkedOn: '2026-12-30' },
  STAMP_DUTY: { title: 'CMS law firm, April 2024: 4% stamp duty in gazetted towns and municipalities. The rate may have changed since', url: 'https://cms.law/en/ken/news-information/the-ministry-of-lands-raises-stamp-duty-on-land-transfers', checkedOn: '2026-12-30' },
  LAND_LAW: { title: 'Constitution of Kenya, Article 65: landholding by non-citizens', url: 'https://klrc.go.ke/index.php/constitution-of-kenya/117-chapter-five-land-and-environment/part-1-land/232-65-landholding-by-non-citizens', checkedOn: '2026-12-29' },
  AGENTS_ACT: { title: 'Estate Agents Act (Cap 533)', url: 'https://new.kenyalaw.org/akn/ke/act/1984/17/eng@2022-12-31', checkedOn: '2026-12-29' },
  AGENTS_LIST: { title: 'Estate Agents Registration Board: 2026 list of registered agents', url: 'https://estateagentsboard.or.ke/official-publication-of-the-2026-kenya-gazette-registered-estate-agents-and-estate-agents-companies/', checkedOn: '2026-12-29' },
  LAND_SEARCH: { title: 'How to do a land search on Ardhisasa (Kenyans.co.ke)', url: 'https://www.kenyans.co.ke/news/89735-ardhisasa-how-conduct-land-search-digitized-records', checkedOn: '2026-12-29' },
} as const satisfies Record<string, ContentSource>;
export type PlanSource = keyof typeof PLAN_SOURCES;

type Extra = { niche?: NicheId; link?: string; cta?: string; sources?: PlanSource[] };
export interface PlanWeek {
  theme: string;
  objective: string;
  niches: [primary: NicheId, secondary: NicheId];
  link: string;
  cta: string;
  /** Monday, LinkedIn. */
  mon: Extra & { title: string; text: string; visual: string };
  /** Tuesday, Instagram carousel and Facebook. */
  tue: Extra & { title: string; text: string; slides: string[]; visual: string };
  /** Wednesday, TikTok and Instagram reel. */
  wed: Extra & { title: string; text: string; scenes: string[] };
  /** Thursday, article brief and WhatsApp Channel update. */
  thu: Extra & { title: string; question: string; description: string; searches: string[]; headings: string[]; whatsapp: string };
  /** Friday, a real listing. Never written in advance. */
  fri: Extra & { pick: string };
  /** Saturday, Facebook community post. */
  sat: Extra & { title: string; text: string; visual: string };
  /** Sunday: newsletter, story or long video. The last week has no Sunday. */
  sun: (Extra & ({ kind: 'EMAIL'; title: string; text: string } | { kind: 'STORY'; title: string; text: string; frames: string[] } | { kind: 'VIDEO'; title: string; text: string; scenes: string[] })) | null;
}

export interface PlanMonth {
  key: 'm1' | 'm2' | 'm3';
  name: string;
  code: string;
  weeks: [first: number, last: number];
  type: CampaignType;
  objective: CampaignObjective;
  goal: string;
  primary: NicheId[];
  secondary: NicheId[];
  pillars: string[];
  message: string;
  channels: MarketingChannel[];
  landingPath: string;
  seoGoal: string;
  leadGoal: string;
  measures: string[];
  needs: string[];
  reviews: string[];
}
const EVERYWHERE: MarketingChannel[] = ['FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'LINKEDIN', 'YOUTUBE', 'WHATSAPP', 'EMAIL', 'SEO'];
export const PLAN_MONTHS: PlanMonth[] = [
  {
    key: 'm1', name: 'Find your place', code: 'find-your-place', weeks: [1, 4], type: 'RENTAL', objective: 'LEAD_GENERATION', landingPath: '/properties/for-rent', channels: EVERYWHERE,
    goal: 'Help people who rent in Nairobi choose well, and earn their first enquiry.', primary: ['YOUNG_PROFESSIONALS', 'FAMILIES_RENTING'], secondary: ['STUDENTS', 'LONG_TERM_TENANTS'],
    pillars: ['Renting made clear', 'Real monthly costs', 'Choosing an area', 'Live homes to rent'], message: 'Renting is easier when you know what to ask. Dwell East gives you the questions, the homes and a person to talk to.',
    seoGoal: 'Publish four renter guides that answer real questions and link to our rental pages.', leadGoal: 'Enquiries and viewing requests on homes to rent. Record the first four weeks as the baseline; do not set a target before then.',
    measures: ['Leads and qualified leads credited to this campaign', 'Viewings requested', 'Leads by niche', 'Time to first contact', 'Unsubscribes for each email'],
    needs: ['At least four live rental listings with checked details', 'Someone to make artwork and film', 'Social accounts ready to post from'], reviews: ['End of week 2: is work on time?', 'End of week 4: record the baseline and choose what to repeat'],
  },
  {
    key: 'm2', name: 'Buy with your eyes open', code: 'buy-with-open-eyes', weeks: [5, 8], type: 'EDUCATIONAL', objective: 'LEAD_GENERATION', landingPath: '/properties/for-sale', channels: EVERYWHERE,
    goal: 'Give buyers the steps, checks and questions they need before they pay anyone.', primary: ['FIRST_TIME_BUYERS', 'DIASPORA_INVESTORS'], secondary: ['LAND_BUYERS', 'GROWING_FAMILIES'],
    pillars: ['Buying step by step', 'Checks before you pay', 'Buying from abroad', 'Land and building'], message: 'A good purchase starts with good questions. We help you ask them before any money moves.',
    seoGoal: 'Publish four buyer guides with sources, linked to homes for sale.', leadGoal: 'Buyer enquiries with a clear budget and area. Compare with the month-one baseline.',
    measures: ['Buyer leads and qualified leads', 'Leads from search engines and from email', 'Saved searches for homes for sale', 'Lost reasons'],
    needs: ['At least four live sale listings with checked details', 'An advocate to read the legal and tax content before it is approved', 'Results from month one'], reviews: ['End of week 6: check questions people are asking', 'End of week 8: compare niches and drop the weakest format'],
  },
  {
    key: 'm3', name: 'Grow with us', code: 'grow-with-us', weeks: [9, 13], type: 'PARTNER', objective: 'OWNER_ACQUISITION', landingPath: '/list-your-property', channels: EVERYWHERE,
    goal: 'Bring in owners, agents and partners who have good homes to offer.', primary: ['LANDLORDS', 'SELLERS'], secondary: ['ESTATE_AGENTS', 'DEVELOPERS', 'RENTAL_INVESTORS', 'OFFICE_TENANTS'],
    pillars: ['Letting well', 'Rental income, honestly', 'Selling with less stress', 'Working with us'], message: 'If you have a home, a building or listings to share, we would like to earn your trust.',
    seoGoal: 'Publish five owner and partner guides, and refresh the best guide from months one and two.', leadGoal: 'Owner enquiries through the “List your property” form, and agents who list their first home.',
    measures: ['Owner enquiries credited to this campaign', 'Opportunities that reach an approved listing', 'New agents with a live listing', 'Commission recorded'],
    needs: ['A sourcing officer to answer owners within a day', 'A tax adviser to read the rental income content', 'Results from months one and two'], reviews: ['End of week 11: owner enquiries and how fast we answered', 'End of week 13: full 90-day review and the next plan'],
  },
];
/** How to split a paid budget, if one is approved. Amounts are never suggested here: the budget owner decides them. */
export const PLAN_BUDGET_SPLIT = [
  { line: 'Boosting the best posts on Facebook and Instagram', share: 40 }, { line: 'Google search ads on high-intent searches', share: 35 }, { line: 'Photos and video of live listings', share: 15 }, { line: 'Held back until the mid-month review', share: 10 },
];

export interface PlanPost { platform: SocialPlatform; format: ContentFormat; title: string; text: string; time: string; brief: ContentBrief }
export interface PlanItem {
  key: string;
  week: number;
  /** Days after the start date, from 0. */
  day: number;
  kind: 'POSTS' | 'LISTING' | 'ARTICLE' | 'EMAIL';
  niche: NicheId;
  title: string;
  link: string;
  role: MarketingResponsibility;
  posts: PlanPost[];
  /** Where its facts come from. Empty means general guidance that states no figure or rule. */
  sources: ContentSource[];
  /** The article brief, listing request or email body. */
  detail: string;
}

const TAGS: Partial<Record<NicheId, string[]>> = {
  STUDENTS: ['StudentHousing', 'NairobiStudents'], YOUNG_PROFESSIONALS: ['NairobiRentals', 'ApartmentHunting'], FAMILIES_RENTING: ['FamilyHomes', 'NairobiRentals'], LONG_TERM_TENANTS: ['RentingInKenya', 'TenantTips'],
  FIRST_TIME_BUYERS: ['FirstHome', 'BuyingAHome'], GROWING_FAMILIES: ['FamilyHomes', 'HomeBuying'], LAND_BUYERS: ['LandInKenya', 'BuyingLand'], DIASPORA_INVESTORS: ['KenyansAbroad', 'KenyanDiaspora'], RENTAL_INVESTORS: ['RentalProperty', 'PropertyInvesting'],
  LANDLORDS: ['KenyaLandlords', 'LettingTips'], SELLERS: ['SellingAHome', 'HomeSellers'], DEVELOPERS: ['PropertyDevelopment', 'KenyaRealEstate'], ESTATE_AGENTS: ['EstateAgents', 'KenyaRealEstate'], OFFICE_TENANTS: ['OfficeSpace', 'NairobiBusiness'], CORPORATE_PARTNERS: ['Partnerships', 'NairobiBusiness'],
};
const hashtagLine = (platform: SocialPlatform, tags: string[]) => (platform === 'WHATSAPP' || platform === 'FACEBOOK' ? '' : `\n\n${tags.slice(0, platform === 'LINKEDIN' ? 3 : 4).map((t) => `#${t}`).join(' ')}`);

function buildWeek(w: PlanWeek, index: number): PlanItem[] {
  const week = index + 1;
  const items: PlanItem[] = [];
  const add = (offset: number, kind: PlanItem['kind'], x: Extra, title: string, role: MarketingResponsibility, detail: string, posts: (Pick<PlanPost, 'platform' | 'format' | 'text'> & { title?: string; visual: string; script?: string[]; assets: string[]; alt: string; also?: number })[] = []) => {
    const niche = x.niche ?? w.niches[0];
    const cta = x.cta ?? w.cta;
    const tags = [...DEFAULT_BRAND.hashtags, ...(TAGS[niche] ?? [])];
    const sources = (x.sources ?? []).map((s) => PLAN_SOURCES[s]);
    items.push({
      key: `w${week}d${offset + 1}`, week, day: index * 7 + offset, kind, niche, title, link: x.link ?? w.link, role, sources, detail,
      posts: posts.map((p) => ({
        platform: p.platform, format: p.format, title: p.title ?? title, time: STARTING_TIMES[p.platform], text: `${p.text}\n\n${cta}.${hashtagLine(p.platform, tags)}`,
        brief: { objective: w.objective, audience: NICHES[niche].audience, cta, hashtags: tags, visual: p.visual, script: p.script ?? [], assetsNeeded: p.assets, altText: p.alt, sources, measurement: 'Leads and qualified leads credited to this post’s own link. Add reach and clicks only when the platform reports them.' },
      })),
    });
  };
  const PHOTO = 'A photo we took or have the right to use';
  const FOOTAGE = 'Vertical video filmed by our team, with written permission from anyone who can be recognised';
  add(0, 'POSTS', w.mon, w.mon.title, 'COPYWRITER', '', [{ platform: 'LINKEDIN', format: 'THOUGHT_LEADERSHIP', text: w.mon.text, visual: w.mon.visual, assets: ['One image, 1200 × 1200'], alt: w.mon.visual }]);
  const slides = w.tue.slides.map((s, i) => `Slide ${i + 1}: ${s}`);
  add(1, 'POSTS', w.tue, w.tue.title, 'GRAPHIC_DESIGNER', '', (['INSTAGRAM', 'FACEBOOK'] as const).map((platform) => ({ platform, format: 'CAROUSEL', text: w.tue.text, visual: w.tue.visual, script: slides, assets: [`${slides.length} slides, 1080 × 1350`], alt: `Carousel titled “${w.tue.title}”. ${w.tue.slides.slice(0, 2).join('. ')}.` })));
  const scenes = w.wed.scenes.map((s, i) => `Scene ${i + 1}: ${s}`);
  add(2, 'POSTS', w.wed, w.wed.title, 'VIDEO_CREATOR', '', ([['TIKTOK', 'SHORT_VIDEO'], ['INSTAGRAM', 'REEL']] as const).map(([platform, format]) => ({ platform, format, text: w.wed.text, visual: 'Vertical video, 1080 × 1920, with captions on screen. Keep words clear of the top and bottom edges.', script: scenes, assets: [FOOTAGE], alt: `Short video: ${w.wed.title}.` })));
  const article = [`Main question: ${w.thu.question}`, `Search description: ${w.thu.description}`, `Searches to test: ${w.thu.searches.join('; ')} (assumed, check them in Search Console)`, `Headings:\n${w.thu.headings.map((x) => `- ${x}`).join('\n')}`, `Link to: ${w.thu.link ?? w.link}, and one related guide`, ...(w.thu.sources?.length ? [`Sources to read again before publishing:\n${w.thu.sources.map((s) => `- ${PLAN_SOURCES[s].title}: ${PLAN_SOURCES[s].url}`).join('\n')}`] : []), 'Length: as long as it takes to answer the question. Explain terms, give no legal or tax advice, and tell readers when to ask a professional.'].join('\n\n');
  add(3, 'ARTICLE', w.thu, w.thu.title, 'SEO_SPECIALIST', article, [{ platform: 'WHATSAPP', format: 'WHATSAPP_UPDATE', title: `${w.thu.title} (Channel)`, text: w.thu.whatsapp, visual: 'Text only, or the article’s cover image.', assets: [], alt: '' }]);
  add(4, 'LISTING', w.fri, `Choose a listing: ${w.fri.pick}`, 'CAMPAIGN_COORDINATOR', `Awaiting verified property information.\n\nChoose ${w.fri.pick}. It must be live on Dwell East, and its agent must confirm the price, details and photos this week.\n\nThen open the calendar, choose “Promote a listing” and pick it. The caption is written from the listing itself. Do not type a price or feature that the listing does not have.\n\nIf no listing fits, cancel this task. Do not publish an example.`);
  add(5, 'POSTS', w.sat, w.sat.title, 'SOCIAL_MEDIA_MANAGER', '', [{ platform: 'FACEBOOK', format: 'COMMUNITY', text: w.sat.text, visual: w.sat.visual, assets: [PHOTO], alt: w.sat.visual }]);
  if (w.sun?.kind === 'EMAIL') add(6, 'EMAIL', w.sun, w.sun.title, 'EMAIL_SPECIALIST', w.sun.text);
  if (w.sun?.kind === 'STORY') add(6, 'POSTS', w.sun, w.sun.title, 'GRAPHIC_DESIGNER', '', [{ platform: 'INSTAGRAM', format: 'STORY', text: w.sun.text, visual: 'Vertical frames, 1080 × 1920, in ivory and dark green. Use Instagram’s own poll and question stickers.', script: w.sun.frames.map((s, i) => `Frame ${i + 1}: ${s}`), assets: [`${w.sun.frames.length} frames`], alt: `Story: ${w.sun.title}.` }]);
  if (w.sun?.kind === 'VIDEO') add(6, 'POSTS', w.sun, w.sun.title, 'VIDEO_CREATOR', '', [{ platform: 'YOUTUBE', format: 'LONG_VIDEO', text: w.sun.text, visual: 'Wide video, 1920 × 1080, with chapters and captions. Thumbnail: a real face or place with up to four words.', script: w.sun.scenes.map((s, i) => `Chapter ${i + 1}: ${s}`), assets: ['Video filmed by our team', 'Thumbnail, 1280 × 720'], alt: `Video: ${w.sun.title}.` }]);
  return items;
}
export const PLAN_ITEMS: PlanItem[] = PLAN_WEEKS.flatMap(buildWeek);
export const planMonthOf = (week: number) => PLAN_MONTHS.find((m) => week >= m.weeks[0] && week <= m.weeks[1])!;
/** Nairobi date (yyyy-mm-dd) a number of days after the start. */
export const planDate = (startsOn: string, day: number) => new Date(Date.parse(`${startsOn}T00:00:00Z`) + day * 86400_000).toISOString().slice(0, 10);
export const isMonday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() === 1;

/** One loading of the plan. Months are loaded one at a time, so that later months can learn from earlier ones. */
export interface MarketingPlan { id: string; startsOn: string; loadedMonths: PlanMonth['key'][]; campaignIds: Partial<Record<PlanMonth['key'], string>>; createdBy: string; createdAt: string; updatedAt: string }
