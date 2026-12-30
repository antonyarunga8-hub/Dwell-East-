import { aiUseSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { applySuggestion } from '@/server/services/marketing-ai';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => applySuggestion(ctx, requireActor(actor), params.id, await parseBody(req, aiUseSchema)));
