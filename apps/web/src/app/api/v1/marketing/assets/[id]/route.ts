import { assetRecordSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { recordAsset } from '@/server/services/marketing-studio';

export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => recordAsset(ctx, requireActor(actor), params.id, await parseBody(req, assetRecordSchema)));
