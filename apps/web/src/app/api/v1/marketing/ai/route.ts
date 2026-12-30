import { aiSettingsSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { aiStatus, saveAiSettings } from '@/server/services/marketing-ai';

export const GET = handle(async ({ ctx, actor }) => aiStatus(ctx, requireActor(actor)));
export const PUT = handle(async ({ req, ctx, actor }) => saveAiSettings(ctx, requireActor(actor), await parseBody(req, aiSettingsSchema)));
