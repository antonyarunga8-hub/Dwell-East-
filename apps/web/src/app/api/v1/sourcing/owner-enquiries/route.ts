import { ownerEnquirySchema } from '@dwell-east/validation';
import { handle, parseBody } from '@/server/http';
import { submitOwnerEnquiry } from '@/server/services/sourcing';

/** Public "list your property" form. */
export const POST = handle(async ({ req, ctx, actor }) => submitOwnerEnquiry(ctx, actor, await parseBody(req, ownerEnquirySchema)), { rateLimit: { limit: 5, windowMs: 10 * 60_000 } });
