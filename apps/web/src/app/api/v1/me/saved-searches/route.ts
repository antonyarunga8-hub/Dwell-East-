import { savedSearchSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createSavedSearch, listSavedSearches } from '@/server/services/saved-searches';

export const GET = handle(async ({ ctx, actor }) => listSavedSearches(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createSavedSearch(ctx, requireActor(actor), await parseBody(req, savedSearchSchema)));
