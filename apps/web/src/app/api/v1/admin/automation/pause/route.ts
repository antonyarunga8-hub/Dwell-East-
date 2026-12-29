import { automationPauseSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { pauseAutomation } from '@/server/services/automation-admin';

export const POST = handle(async ({ req, ctx, actor }) => pauseAutomation(ctx, requireActor(actor), await parseBody(req, automationPauseSchema)));
