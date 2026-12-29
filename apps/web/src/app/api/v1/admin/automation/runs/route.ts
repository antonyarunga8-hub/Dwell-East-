import { z } from '@dwell-east/validation';
import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { automationRuns, retryExecution } from '@/server/services/automation-admin';

const q = z.object({ ruleId: z.string().max(80).optional(), status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'SKIPPED']).optional() });
export const GET = handle(async ({ req, ctx, actor }) => automationRuns(ctx, requireActor(actor), parseQuery(req, q)));
/** Try a failed step again. */
export const POST = handle(async ({ req, ctx, actor }) => retryExecution(ctx, requireActor(actor), (await parseBody(req, z.object({ id: z.string().min(1).max(300) }))).id));
