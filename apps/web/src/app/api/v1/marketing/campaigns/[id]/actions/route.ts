import { campaignActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnCampaign } from '@/server/services/marketing';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnCampaign(ctx, requireActor(actor), params.id, await parseBody(req, campaignActionSchema)));
