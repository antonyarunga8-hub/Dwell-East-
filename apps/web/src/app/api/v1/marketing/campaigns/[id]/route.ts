import { campaignInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getCampaign, updateCampaign } from '@/server/services/marketing';

export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getCampaign(ctx, requireActor(actor), params.id));
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateCampaign(ctx, requireActor(actor), params.id, await parseBody(req, campaignInputSchema)));
