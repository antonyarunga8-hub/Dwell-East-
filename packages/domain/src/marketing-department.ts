import type { Campaign, SocialPlatform } from './marketing';

// ---------------- Responsibilities ----------------
/** The work a marketing department covers. These are responsibilities to give to real staff accounts, not staff. */
export const MARKETING_RESPONSIBILITIES = {
  MARKETING_DIRECTOR: { title: 'Marketing Director / Head of Marketing', summary: 'Sets direction, owns the budget and gives final approval.' },
  OPERATIONS_MANAGER: { title: 'Marketing Operations Manager', summary: 'Keeps the pipeline, tasks and automation running.' },
  DIGITAL_STRATEGIST: { title: 'Digital Marketing Strategist', summary: 'Turns briefs into channel plans and targets.' },
  SEO_SPECIALIST: { title: 'SEO Specialist', summary: 'Improves how pages and listings are found in search.' },
  SOCIAL_MEDIA_MANAGER: { title: 'Social Media Manager', summary: 'Runs the content calendar and publishes posts.' },
  CONTENT_STRATEGIST: { title: 'Content Strategist', summary: 'Plans themes, formats and the content mix.' },
  COPYWRITER: { title: 'Content Writer / Copywriter', summary: 'Writes captions, articles, emails and landing pages.' },
  GRAPHIC_DESIGNER: { title: 'Graphic Designer', summary: 'Produces artwork and brand assets.' },
  VIDEO_CREATOR: { title: 'Video Content Creator', summary: 'Films and edits property and location video.' },
  PERFORMANCE_SPECIALIST: { title: 'Performance Marketing Specialist', summary: 'Runs paid advertising and records its spend.' },
  EMAIL_SPECIALIST: { title: 'Email Marketing Specialist', summary: 'Prepares email campaigns for people who opted in.' },
  MARKETING_ANALYST: { title: 'Marketing Analyst', summary: 'Measures campaigns and writes results reports.' },
  CAMPAIGN_COORDINATOR: { title: 'Campaign Coordinator', summary: 'Moves campaigns from brief to completion on time.' },
} as const;
export type MarketingResponsibility = keyof typeof MARKETING_RESPONSIBILITIES;
export const MARKETING_RESPONSIBILITY_KEYS = Object.keys(MARKETING_RESPONSIBILITIES) as MarketingResponsibility[];
export interface ResponsibilityAssignment { id: MarketingResponsibility; assigneeUids: string[]; updatedBy: string; updatedAt: string }

// ---------------- Campaign pipeline ----------------
export const CAMPAIGN_TYPES = ['PROPERTY_PROMOTION', 'LOCATION_MARKETING', 'BRAND_AWARENESS', 'LEAD_GENERATION', 'RENTAL', 'PROPERTY_SALE', 'AGENT_RECRUITMENT', 'PARTNER', 'EDUCATIONAL', 'ORGANIC_SOCIAL', 'EMAIL', 'SEO_CONTENT', 'LANDING_PAGE'] as const;
export type CampaignType = (typeof CAMPAIGN_TYPES)[number];
export const PIPELINE_STAGES = ['BRIEF', 'STRATEGY', 'CONTENT_PLANNING', 'CONTENT_CREATION', 'REVIEW', 'APPROVAL', 'SCHEDULING', 'PUBLISHING', 'MEASUREMENT', 'OPTIMIZATION'] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];
/** What to write down before a stage can be finished. */
export const STAGE_PROMPTS: Record<PipelineStage, string> = {
  BRIEF: 'What is this campaign for, who is it for, and how will we know it worked?',
  STRATEGY: 'Which channels and messages will we use, and why?',
  CONTENT_PLANNING: 'What content is needed, by when, and who makes it?',
  CONTENT_CREATION: 'What was made, and where is it?',
  REVIEW: 'What was checked: facts, prices, photo rights and links?',
  APPROVAL: 'What was approved, and were there any conditions?',
  SCHEDULING: 'What goes out, and when?',
  PUBLISHING: 'What went live, and was anything left out?',
  MEASUREMENT: 'What do the recorded results show?',
  OPTIMIZATION: 'What will we keep, change or stop next time?',
};
/** One finished (or sent back) stage. Append-only. */
export interface CampaignStageEntry { id: string; campaignId: string; stage: PipelineStage; action: 'COMPLETED' | 'SENT_BACK'; toStage: PipelineStage | null; record: string; byUid: string; at: string }

export interface PipelineEvidence { contentItems: number; approvedItems: number; publishedItems: number }
const REVIEWED = ['APPROVED', 'ACTIVE', 'PAUSED', 'COMPLETED'];
/** Why a stage cannot be finished yet, or null. Later stages rest on evidence in the system, not on someone's word. */
export function stageBlocker(stage: PipelineStage, c: Pick<Campaign, 'status'>, e: PipelineEvidence): string | null {
  switch (stage) {
    case 'CONTENT_CREATION': return e.contentItems ? null : 'Add at least one post, email or landing page first';
    case 'REVIEW': return c.status === 'IN_REVIEW' || REVIEWED.includes(c.status) ? null : 'Send the campaign for review first';
    case 'APPROVAL': return REVIEWED.includes(c.status) ? null : 'A marketing manager must approve the campaign first';
    case 'SCHEDULING': return e.approvedItems ? null : 'At least one post, email or page must be approved first';
    case 'PUBLISHING': return !e.publishedItems ? 'Nothing has gone live yet' : ['ACTIVE', 'PAUSED', 'COMPLETED'].includes(c.status) ? null : 'Activate the campaign first';
    case 'OPTIMIZATION': return c.status === 'COMPLETED' ? null : 'Complete the campaign first';
    default: return null;
  }
}
export const nextStage = (s: PipelineStage): PipelineStage | null => PIPELINE_STAGES[PIPELINE_STAGES.indexOf(s) + 1] ?? null;

// ---------------- Tasks ----------------
export const MARKETING_TASK_STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED'] as const;
export type MarketingTaskStatus = (typeof MARKETING_TASK_STATUSES)[number];
export interface MarketingTask {
  id: string;
  title: string;
  notes: string | null;
  campaignId: string | null;
  propertyId: string | null;
  responsibility: MarketingResponsibility | null;
  /** null: nobody holds the responsibility yet, so a manager must assign it. */
  assigneeUid: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: MarketingTaskStatus;
  dueAt: string;
  sourceKey: string | null;
  /** Tasks that must be finished first. */
  dependsOn?: string[];
  /** Library images attached to the task. */
  assetIds?: string[];
  /** What counts as done. */
  deliverable?: string | null;
  createdBy: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------- Publishing, reports, consent ----------------
export interface PublishAttempt { id: string; postId: string; platform: SocialPlatform; mode: 'AUTOMATIC' | 'MANUAL'; outcome: 'PUBLISHED' | 'REJECTED' | 'UNKNOWN'; detail: string | null; url: string | null; byUid: string; at: string }
/** Figures as they stood when the campaign ended. Built only from recorded leads, commission and spend. */
export interface CampaignReport { id: string; campaignId: string; figures: Record<string, number | null>; postsPublished: number; postsFailed: number; emailsSubmitted: number; createdAt: string }
/** Append-only proof of when someone agreed to, or withdrew from, marketing. */
export interface MarketingConsent { id: string; uid: string; granted: boolean; source: 'REGISTRATION' | 'SETTINGS' | 'UNSUBSCRIBE_LINK'; at: string }

// ---------------- Connections ----------------
export const CONNECTION_IDS = ['FACEBOOK', 'INSTAGRAM', 'LINKEDIN', 'TIKTOK', 'YOUTUBE', 'GOOGLE_ADS', 'GOOGLE_ANALYTICS', 'SEARCH_CONSOLE', 'EMAIL', 'WHATSAPP'] as const;
export type ConnectionId = (typeof CONNECTION_IDS)[number];
/**
 * CONNECTED only after a real call to the provider succeeded. AWAITING_AUTHORISATION: some settings are in place but not
 * all. DISCONNECTED: it worked once and its settings are now gone. The rest come from the last test’s own error.
 */
export const CONNECTION_STATES = ['NOT_CONNECTED', 'AWAITING_AUTHORISATION', 'NOT_TESTED', 'CONNECTED', 'PERMISSIONS_INCOMPLETE', 'EXPIRED', 'UNAVAILABLE', 'DISCONNECTED', 'ERROR', 'BY_HAND'] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];
/** Reads the provider’s status code, which our connectors put first in the message. */
export function failureState(error: string | null): Extract<ConnectionState, 'EXPIRED' | 'PERMISSIONS_INCOMPLETE' | 'UNAVAILABLE' | 'ERROR'> {
  const e = error ?? '';
  if (/^401\b|expired|invalid_grant|session has been invalidated/i.test(e)) return 'EXPIRED';
  if (/^403\b|permission|not authori[sz]ed|scope/i.test(e)) return 'PERMISSIONS_INCOMPLETE';
  if (/^(429|5\d\d)\b|no answer|timed? ?out/i.test(e)) return 'UNAVAILABLE';
  return 'ERROR';
}
export interface ConnectionCheck { id: ConnectionId; ok: boolean; account: string | null; error: string | null; checkedBy: string; checkedAt: string }
