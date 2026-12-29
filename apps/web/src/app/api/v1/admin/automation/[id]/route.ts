import { automationRuleUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { updateRule } from '@/server/services/automation-admin';

export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateRule(ctx, requireActor(actor), params.id, await parseBody(req, automationRuleUpdateSchema)));
