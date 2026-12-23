import { enquiryInputSchema } from '@dwell-east/validation';
import { handle, parseBody } from '@/server/http';
import { submitEnquiry } from '@/server/services/crm';

export const POST = handle(async ({ req, ctx, actor }) => {
  const r = await submitEnquiry(ctx, actor, await parseBody(req, enquiryInputSchema));
  return { enquiryId: r.enquiryId, leadId: r.leadId };
}, { rateLimit: { limit: 10, windowMs: 10 * 60_000 } });
