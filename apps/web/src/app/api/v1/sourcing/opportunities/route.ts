import { SOURCING_STAGES } from '@dwell-east/domain';
import { opportunityInputSchema, z } from '@dwell-east/validation';
import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { createOpportunity, listOpportunities } from '@/server/services/sourcing';

const q = z.object({ scope: z.enum(['mine', 'unassigned', 'all']).optional(), stage: z.enum(SOURCING_STAGES).optional() });
export const GET = handle(async ({ req, ctx, actor }) => listOpportunities(ctx, requireActor(actor), parseQuery(req, q)));
export const POST = handle(async ({ req, ctx, actor }) => createOpportunity(ctx, requireActor(actor), await parseBody(req, opportunityInputSchema)));
