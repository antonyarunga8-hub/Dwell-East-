import type { MarketingResponsibility, MarketingTask } from './marketing-department';

/** A task that comes with the role. `dueInDays` counts from the day someone adds it. */
export interface TaskTemplate { title: string; notes: string; deliverable: string; dueInDays: number; priority: MarketingTask['priority'] }
export interface RoleManual {
  purpose: string;
  duties: string[];
  skills: string[];
  reportsTo: MarketingResponsibility | null;
  escalatesTo: MarketingResponsibility | 'PLATFORM_ADMIN';
  deliverables: string[];
  /** The account role this work needs. The server checks permissions by account role, never by this manual. */
  accountRole: 'MARKETING_SPECIALIST' | 'MARKETING_MANAGER';
  mayApprove: string[];
  templates: TaskTemplate[];
  /** Each one can be worked out from records in the app, or says where the figure comes from. */
  measures: string[];
}
const t = (title: string, notes: string, deliverable: string, dueInDays: number, priority: TaskTemplate['priority'] = 'MEDIUM'): TaskTemplate => ({ title, notes, deliverable, dueInDays, priority });
const NONE = ['Nothing. A marketing manager approves this work'];

/** What account roles can do in marketing. Kept next to the manual so the two are read together. */
export const ACCOUNT_ROLE_POWERS = {
  MARKETING_SPECIALIST: ['Create and edit campaigns, posts, emails and tasks', 'Send work for approval', 'Record spend and published links', 'Research niches and add evidence', 'Ask the AI assistant for drafts, once it is switched on', 'See results'],
  MARKETING_MANAGER: ['Everything a specialist can do', 'Approve or return other people’s work, never their own', 'Assign responsibilities and any task', 'Test connections', 'Change brand rules and approve library images', 'Publish pages and articles'],
} as const;

export const ROLE_MANUAL: Record<MarketingResponsibility, RoleManual> = {
  MARKETING_DIRECTOR: {
    purpose: 'Decides where marketing effort and money go, and answers for the results.', reportsTo: null, escalatesTo: 'PLATFORM_ADMIN', accountRole: 'MARKETING_MANAGER',
    duties: ['Set the goal for each month', 'Choose the primary and secondary niches', 'Decide campaign budgets', 'Give final approval on campaigns', 'Lead the monthly review'],
    skills: ['Marketing leadership', 'Budgeting', 'Reading results', 'Knowledge of the Nairobi property market'],
    deliverables: ['Monthly objectives', 'Approved budgets', 'Monthly review notes'], mayApprove: ['Campaigns and budgets', 'Posts and emails', 'Brand rules'],
    templates: [t('Set this month’s marketing objective', 'Read last month’s results and the niche evidence. Choose one objective and up to three niches.', 'Objective and niches written in the campaign brief', 3, 'HIGH'), t('Decide the campaign budget', 'Set an amount, or confirm that there is no paid activity this month.', 'Budget entered on the campaign', 5, 'HIGH'), t('Hold the monthly review', 'Compare results with the objective. Decide what to keep, change and stop.', 'Pipeline record for the optimisation stage', 30)],
    measures: ['Qualified leads against last month', 'Cost per qualified lead, where spend is recorded', 'Campaigns reviewed within a week of ending'],
  },
  OPERATIONS_MANAGER: {
    purpose: 'Keeps work moving so nothing is late, lost or stuck.', reportsTo: 'MARKETING_DIRECTOR', escalatesTo: 'MARKETING_DIRECTOR', accountRole: 'MARKETING_MANAGER',
    duties: ['Assign tasks that have no owner', 'Clear work waiting for approval', 'Check failed posts and automation', 'Keep connections working', 'Plan cover for absences'],
    skills: ['Project coordination', 'Clear communication', 'Comfort with systems'], deliverables: ['A clear task list each Monday', 'A record of incidents and fixes'], mayApprove: ['Posts and emails', 'Campaigns, when the director delegates it'],
    templates: [t('Clear tasks with no owner', 'Open Tasks and give each unowned task to someone.', 'No unowned tasks', 1, 'HIGH'), t('Check failed and overdue posts', 'Open the overview. For each one, retry, reschedule or cancel.', 'No failed or overdue posts left unexplained', 1, 'HIGH'), t('Test every connected platform', 'Open Connections and run each test. Renew anything about to expire.', 'A passed test for each connection', 7)],
    measures: ['Overdue tasks', 'Tasks with no owner', 'Hours from review request to decision'],
  },
  DIGITAL_STRATEGIST: {
    purpose: 'Turns the monthly objective into a channel plan.', reportsTo: 'MARKETING_DIRECTOR', escalatesTo: 'MARKETING_DIRECTOR', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Write campaign briefs', 'Choose channels for each niche', 'Research niches and record evidence', 'Define what each campaign will measure'],
    skills: ['Campaign planning', 'Audience research', 'Tracking links and attribution'], deliverables: ['Campaign briefs', 'Niche research with sources'], mayApprove: NONE,
    templates: [t('Write the campaign brief', 'Cover the objective, audience, message, channels and how we will know it worked.', 'Finished brief stage in the pipeline', 4, 'HIGH'), t('Research one niche', 'Check each assumption. Add at least two pieces of evidence, one from our own records if there is any.', 'Niche with evidence and a confidence level', 7), t('Compare channels', 'Look at leads by source for the last 30 days. Recommend where to spend more or less effort.', 'Recommendation on the campaign', 7)],
    measures: ['Campaigns with a complete brief before content starts', 'Niches with medium or high confidence'],
  },
  SEO_SPECIALIST: {
    purpose: 'Helps people find Dwell East through search.', reportsTo: 'DIGITAL_STRATEGIST', escalatesTo: 'DIGITAL_STRATEGIST', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Write article briefs', 'Review page titles, descriptions and links', 'Check neighbourhood and listing pages', 'Read Search Console once it is connected'],
    skills: ['Search intent', 'On-page optimisation', 'Search Console', 'Technical SEO basics'], deliverables: ['Article briefs', 'Page improvement notes'], mayApprove: NONE,
    templates: [t('Write an article brief', 'State the question, the reader, the headings, links to our own pages, and sources for every fact.', 'Brief attached to the article draft', 3), t('Review one page', 'Check the title, description, headings, links and image descriptions.', 'Updated draft in Pages and articles', 5)],
    measures: ['Leads from search engines', 'Search clicks and impressions, once Search Console is connected'],
  },
  SOCIAL_MEDIA_MANAGER: {
    purpose: 'Runs the calendar and publishes approved posts on time.', reportsTo: 'CONTENT_STRATEGIST', escalatesTo: 'OPERATIONS_MANAGER', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Keep the calendar two weeks ahead', 'Publish approved posts and record the live link', 'Answer comments and pass enquiries to an agent', 'Report posts that fail'],
    skills: ['Platform knowledge', 'Community care', 'Attention to detail'], deliverables: ['A full calendar', 'A live link for every published post'], mayApprove: NONE,
    templates: [t('Prepare next week’s posts', 'Check that each post has its image, link and approval.', 'All of next week’s posts approved', 4, 'HIGH'), t('Answer comments and messages', 'Reply politely. Send property questions to an agent, and never share personal details in public.', 'No unanswered comments', 1)],
    measures: ['Posts published on the planned day', 'Published posts with a recorded link', 'Leads credited to posts'],
  },
  CONTENT_STRATEGIST: {
    purpose: 'Decides what we talk about, to whom, and in which format.', reportsTo: 'MARKETING_DIRECTOR', escalatesTo: 'MARKETING_DIRECTOR', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Set weekly themes', 'Balance education, listings and brand', 'Keep the 90-day plan current', 'Check that content fits its niche'],
    skills: ['Editorial planning', 'Storytelling', 'Reading results'], deliverables: ['Weekly themes', 'An updated content plan'], mayApprove: NONE,
    templates: [t('Review next week’s theme', 'Check it still fits the objective and the listings we have.', 'Confirmed or changed theme', 3), t('Find gaps in the calendar', 'Filter by niche and platform. Add drafts where a priority niche has nothing.', 'Drafts for each gap', 5)],
    measures: ['Share of posts tied to a priority niche', 'Leads by niche'],
  },
  COPYWRITER: {
    purpose: 'Writes clear, true words that help people take the next step.', reportsTo: 'CONTENT_STRATEGIST', escalatesTo: 'CONTENT_STRATEGIST', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Write captions, articles, emails and pages', 'Check every fact against its source', 'Adapt copy for each platform', 'Rewrite AI drafts in our voice'],
    skills: ['Plain writing', 'Editing', 'Fact checking'], deliverables: ['Approved copy with sources'], mayApprove: NONE,
    templates: [t('Write an article from its brief', 'Follow the headings. Link every fact to a source. Send it for review.', 'Article in review', 5), t('Write a property post', 'Use only the live listing’s details. Do not add anything the listing does not say.', 'Post in review', 2)],
    measures: ['Work approved without being returned', 'Work delivered by its due date'],
  },
  GRAPHIC_DESIGNER: {
    purpose: 'Makes artwork that is on brand and easy to read.', reportsTo: 'CONTENT_STRATEGIST', escalatesTo: 'CONTENT_STRATEGIST', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Design posts, covers and email images', 'Keep the image library tidy, with rights recorded', 'Label AI-made images', 'Write image descriptions'],
    skills: ['Layout and type', 'Brand systems', 'Accessible design'], deliverables: ['Finished artwork in the library'], mayApprove: NONE,
    templates: [t('Design a carousel', 'Follow the slide list in the post’s brief and the artwork sizes in Brand.', 'Images in the library with rights recorded', 4), t('Record rights for library images', 'Fill in source, rights and end date for images that have none.', 'No images without a record', 7)],
    measures: ['Artwork delivered by its due date', 'Library images with a complete record'],
  },
  VIDEO_CREATOR: {
    purpose: 'Films and edits homes, streets and explainers.', reportsTo: 'CONTENT_STRATEGIST', escalatesTo: 'CONTENT_STRATEGIST', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Plan shots from the script', 'Get permission before filming people or homes', 'Edit for each platform', 'Add captions'],
    skills: ['Filming on a phone or camera', 'Editing', 'Sound and light'], deliverables: ['Edited video with captions', 'Signed permissions'], mayApprove: NONE,
    templates: [t('Film a short video', 'Follow the script in the post’s brief. Get written permission from the owner and anyone who can be recognised.', 'Edited vertical video with captions', 5), t('Film a neighbourhood', 'Film public places in daylight. Do not film faces, number plates or inside private property.', 'Clips stored and labelled by location', 7)],
    measures: ['Videos delivered by their due date', 'Videos with permissions recorded'],
  },
  PERFORMANCE_SPECIALIST: {
    purpose: 'Runs paid advertising inside the approved budget.', reportsTo: 'DIGITAL_STRATEGIST', escalatesTo: 'MARKETING_DIRECTOR', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Set up ads in the ad accounts', 'Use our tracked links', 'Record spend from invoices', 'Pause ads that do not work'],
    skills: ['Google Ads and Meta Ads', 'Testing', 'Budget control'], deliverables: ['Recorded spend with references', 'A short test report'], mayApprove: ['Nothing. Only the budget owner can raise spend'],
    templates: [t('Prepare a paid test', 'Write the audience, message, amount and end date. Do not start before the budget is approved.', 'Test plan on the campaign', 4), t('Record last week’s spend', 'Copy amounts from the platform bill, with its reference.', 'Spend entries on each campaign', 2)],
    measures: ['Cost per qualified lead', 'Spend against budget'],
  },
  EMAIL_SPECIALIST: {
    purpose: 'Writes to people who asked to hear from us, and nobody else.', reportsTo: 'CONTENT_STRATEGIST', escalatesTo: 'OPERATIONS_MANAGER', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Prepare newsletters', 'Choose the right group of subscribers', 'Watch unsubscribes', 'Keep the sending domain healthy'],
    skills: ['Email writing', 'Consent rules', 'Deliverability'], deliverables: ['Approved emails', 'A note on results after each send'], mayApprove: NONE,
    templates: [t('Prepare the next newsletter', 'Write one main story and one next step. Check every link.', 'Email in review', 4), t('Review the last email', 'Compare unsubscribes with the number sent. Note what to change.', 'Note on the campaign', 7)],
    measures: ['Unsubscribes for each email sent', 'Leads from email'],
  },
  MARKETING_ANALYST: {
    purpose: 'Explains what the records show, and what they do not.', reportsTo: 'MARKETING_DIRECTOR', escalatesTo: 'MARKETING_DIRECTOR', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Write weekly and monthly reports', 'Check attribution and niche labels', 'Point out gaps in the data', 'Review AI suggestions against the records'],
    skills: ['Data analysis', 'Clear writing', 'Healthy doubt'], deliverables: ['Weekly summary', 'Monthly report'], mayApprove: NONE,
    templates: [t('Write the weekly summary', 'Cover leads, qualified leads, viewings and lost reasons. Say where the numbers are too small to mean anything.', 'Summary shared with the team', 2), t('Check lead niches', 'Find leads with no niche and ask their agents to set one.', 'Fewer leads without a niche', 7)],
    measures: ['Reports delivered on time', 'Share of leads with a known source and niche'],
  },
  CAMPAIGN_COORDINATOR: {
    purpose: 'Takes each campaign from brief to finish.', reportsTo: 'OPERATIONS_MANAGER', escalatesTo: 'OPERATIONS_MANAGER', accountRole: 'MARKETING_SPECIALIST',
    duties: ['Move campaigns through the pipeline', 'Chase late work', 'Choose approved listings to promote', 'Collect results at the end'],
    skills: ['Organisation', 'Follow-through', 'Working with agents'], deliverables: ['An up-to-date pipeline', 'Confirmed listings for property posts'], mayApprove: NONE,
    templates: [t('Choose a listing to promote', 'Pick a live listing whose details and photos you have checked with its agent.', 'Property post drafted from the listing', 2, 'HIGH'), t('Check campaign progress', 'Open each running campaign. Record what is done and what is stuck.', 'Pipeline records', 2)],
    measures: ['Campaigns finished on their end date', 'Property slots filled before their publishing day'],
  },
};
