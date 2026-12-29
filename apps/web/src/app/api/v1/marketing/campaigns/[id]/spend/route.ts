import { campaignSpendSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { recordSpend } from '@/server/services/marketing';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => recordSpend(ctx, requireActor(actor), params.id, await parseBody(req, campaignSpendSchema)));
