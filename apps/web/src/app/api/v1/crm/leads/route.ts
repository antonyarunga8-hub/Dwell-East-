import { z } from 'zod';
import { LEAD_STAGES } from '@dwell-east/domain';
import { manualLeadSchema } from '@dwell-east/validation';
import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { createManualLead, listLeads } from '@/server/services/crm';
const q = z.object({ stage: z.enum(LEAD_STAGES).optional(), scope: z.enum(['mine', 'agency', 'all', 'unassigned']).optional(), page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(100).optional() });
export const GET = handle(async ({ req, ctx, actor }) => listLeads(ctx, requireActor(actor), parseQuery(req, q)));
export const POST = handle(async ({ req, ctx, actor }) => createManualLead(ctx, requireActor(actor), await parseBody(req, manualLeadSchema)));
