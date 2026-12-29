import { marketingEmailActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnMarketingEmail } from '@/server/services/marketing';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnMarketingEmail(ctx, requireActor(actor), params.id, await parseBody(req, marketingEmailActionSchema)));
