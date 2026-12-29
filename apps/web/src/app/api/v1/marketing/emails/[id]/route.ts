import { marketingEmailInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { saveMarketingEmail } from '@/server/services/marketing';
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => saveMarketingEmail(ctx, requireActor(actor), await parseBody(req, marketingEmailInputSchema), params.id));
