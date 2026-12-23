import { moderationDecisionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { moderateProperty } from '@/server/services/properties';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => moderateProperty(ctx, requireActor(actor), params.id, await parseBody(req, moderationDecisionSchema)));
