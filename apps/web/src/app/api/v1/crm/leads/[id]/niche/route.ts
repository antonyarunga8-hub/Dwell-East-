import { leadNicheSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { setLeadNiche } from '@/server/services/crm';

export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => setLeadNiche(ctx, requireActor(actor), params.id, (await parseBody(req, leadNicheSchema)).niche));
