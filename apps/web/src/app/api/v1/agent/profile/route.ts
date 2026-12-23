import { agentProfileSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { becomeIndependentAgent, getMyAgentProfile, updateMyAgentProfile } from '@/server/services/agencies';

export const GET = handle(async ({ ctx, actor }) => getMyAgentProfile(ctx, requireActor(actor)));
export const PUT = handle(async ({ req, ctx, actor }) => updateMyAgentProfile(ctx, requireActor(actor), await parseBody(req, agentProfileSchema)));
/** Apply as an independent agent (inactive until approved by the platform). */
export const POST = handle(async ({ ctx, actor }) => becomeIndependentAgent(ctx, requireActor(actor)));
