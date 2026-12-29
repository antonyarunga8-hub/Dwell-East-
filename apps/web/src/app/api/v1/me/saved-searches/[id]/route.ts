import { savedSearchUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { deleteSavedSearch, updateSavedSearch } from '@/server/services/saved-searches';

export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateSavedSearch(ctx, requireActor(actor), params.id, await parseBody(req, savedSearchUpdateSchema)));
export const DELETE = handle<{ id: string }>(async ({ ctx, actor, params }) => deleteSavedSearch(ctx, requireActor(actor), params.id));
