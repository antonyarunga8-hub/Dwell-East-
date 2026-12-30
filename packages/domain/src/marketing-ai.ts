import type { SocialPlatform } from './marketing';
import type { StatementKind } from './marketing-content';
import type { MarketingResponsibility } from './marketing-department';

/**
 * The marketing assistant writes drafts and suggestions. It has no tools: it cannot publish, send, spend, assign or read
 * the database. Our server picks what it may see, checks what comes back, and a person decides what to use.
 */
export const AI_TASKS = {
  NICHE_RESEARCH: { name: 'Research a niche', does: 'Suggests needs, questions and content for one audience, and says what still needs evidence.', drafts: 'none' },
  CAMPAIGN_BRIEF: { name: 'Plan a campaign', does: 'Suggests an objective, message, channels and measures.', drafts: 'none' },
  SOCIAL_POST: { name: 'Write social posts', does: 'Drafts a post for each platform you choose.', drafts: 'posts' },
  VIDEO_SCRIPT: { name: 'Write a video script', does: 'Drafts a short video with a hook, scenes and spoken words.', drafts: 'posts' },
  PROPERTY_POST: { name: 'Promote a listing', does: 'Drafts posts from a live listing’s own details.', drafts: 'posts' },
  EMAIL: { name: 'Write an email', does: 'Drafts a newsletter for people who opted in.', drafts: 'email' },
  SEO_BRIEF: { name: 'Plan an article', does: 'Suggests headings, search questions, a title and a description.', drafts: 'none' },
  SCHEDULE: { name: 'Suggest a schedule', does: 'Looks at the calendar for gaps and clashes.', drafts: 'none' },
  RESULTS: { name: 'Explain the results', does: 'Summarises recorded results and suggests what to try next.', drafts: 'none' },
  NEXT_ACTIONS: { name: 'Suggest next steps', does: 'Looks at open work and suggests tasks.', drafts: 'none' },
  RULES: { name: 'Suggest automation changes', does: 'Suggests which existing rules to switch on or off. An administrator decides.', drafts: 'none' },
  QUESTION: { name: 'Ask a question', does: 'Answers from the marketing records you are allowed to see.', drafts: 'none' },
} as const;
export type AiTask = keyof typeof AI_TASKS;
export const AI_TASK_KEYS = Object.keys(AI_TASKS) as [AiTask, ...AiTask[]];

export interface AiStatement { kind: StatementKind; text: string; sourceIds: string[] }
export interface AiDraft { platform: SocialPlatform | 'EMAIL'; title: string; text: string; cta: string; hashtags: string[]; visual: string; script: string[]; altText: string }
/** The only things a suggestion can turn into. Each one is carried out by a person, with that person’s own permissions. */
export type AiAction =
  | { type: 'CREATE_TASK'; title: string; notes: string; responsibility: MarketingResponsibility; dueInDays: number }
  | { type: 'SET_RULE'; ruleId: string; enabled: boolean; reason: string };
export interface AiOutput { summary: string; statements: AiStatement[]; drafts: AiDraft[]; actions: AiAction[] }

export interface AiSource { id: string; label: string }
export const AI_FAILURES = {
  AUTH: 'The AI provider refused our key. An administrator needs to check it.', RATE_LIMIT: 'The AI provider is busy. Try again in a few minutes.', UNAVAILABLE: 'The AI provider did not answer. Try again later.',
  REFUSED: 'The AI provider declined this request. Reword it, or write this one yourself.', TOO_LONG: 'The answer was cut off. Ask for less at once.', BAD_OUTPUT: 'The answer did not pass our checks, so it was thrown away. Try again.', REJECTED: 'The AI provider rejected the request. An administrator should check the model setting.',
} as const;
export type AiFailure = keyof typeof AI_FAILURES;

export interface AiRun {
  id: string;
  task: AiTask;
  promptVersion: string;
  provider: string;
  model: string;
  byUid: string;
  status: 'RUNNING' | 'DONE' | 'FAILED';
  /** What the person typed or chose. */
  request: Record<string, unknown>;
  sources: AiSource[];
  output: AiOutput | null;
  /** Problems our own checks found in the answer. */
  warnings: string[];
  failure: AiFailure | null;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
  /** Money held while running, so that people working at once cannot pass the limit. */
  reservedMicros: number;
  used: { kind: 'draft' | 'action'; index: number; madeId: string; byUid: string; at: string }[];
  startedAt: string;
  finishedAt: string | null;
  /** The words are removed after this. Usage totals stay. */
  deleteAfter: string;
}
export interface AiSettings { enabled: boolean; monthlyLimitUsd: number; dailyRunsPerPerson: number; keepDays: number; updatedBy: string | null; updatedAt: string | null;
  /** Who accepted the provider’s data terms, and for which provider and model. Changing either needs a new approval. */
  dataTerms: { provider: string; model: string; byUid: string; at: string } | null;
  check: { ok: boolean; error: string | null; at: string } | null }
/** Off until an administrator switches it on and sets a limit, because every request costs money. */
export const DEFAULT_AI_SETTINGS: AiSettings = { enabled: false, monthlyLimitUsd: 0, dailyRunsPerPerson: 20, keepDays: 90, updatedBy: null, updatedAt: null, dataTerms: null, check: null };
export interface AiUsage { id: string; runs: number; inputTokens: number; outputTokens: number; costMicros: number; reservedMicros: number }
export type AiState = 'NOT_CONFIGURED' | 'OFF' | 'NOT_TESTED' | 'READY' | 'ERROR';

/** A claimed fact must point to material we supplied. Anything else is shown as a guess. */
export function checkStatements(statements: AiStatement[], sources: AiSource[]): { statements: AiStatement[]; downgraded: number } {
  const known = new Set(sources.map((s) => s.id));
  // What staff typed, and our own unchecked notes about a niche, cannot turn a statement into a verified fact.
  const proves = (id: string) => id !== 'request' && id !== 'niche';
  let downgraded = 0;
  const out = statements.map((s) => {
    const sourceIds = s.sourceIds.filter((id) => known.has(id));
    if ((s.kind === 'VERIFIED_FACT' && !sourceIds.some(proves)) || (s.kind === 'USER_PROVIDED' && !sourceIds.length)) { downgraded++; return { ...s, kind: 'HYPOTHESIS' as const, sourceIds }; }
    return { ...s, sourceIds };
  });
  return { statements: out, downgraded };
}
