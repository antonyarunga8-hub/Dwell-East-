import { campaignInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createCampaign, listCampaigns } from '@/server/services/marketing';

export const GET = handle(async ({ ctx, actor }) => listCampaigns(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createCampaign(ctx, requireActor(actor), await parseBody(req, campaignInputSchema)));
