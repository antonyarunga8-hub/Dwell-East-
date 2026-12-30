import { listingPostSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { postsFromListing, promotable } from '@/server/services/marketing-plan';

export const GET = handle(async ({ ctx, actor }) => promotable(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => postsFromListing(ctx, requireActor(actor), await parseBody(req, listingPostSchema)));
