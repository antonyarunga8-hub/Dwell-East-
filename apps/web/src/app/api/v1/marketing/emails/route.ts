import { marketingEmailInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { saveMarketingEmail } from '@/server/services/marketing';
export const POST = handle(async ({ req, ctx, actor }) => saveMarketingEmail(ctx, requireActor(actor), await parseBody(req, marketingEmailInputSchema)));
