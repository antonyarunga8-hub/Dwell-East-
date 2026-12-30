import { handle, requireActor } from '@/server/http';
import { removeStatement } from '@/server/services/marketing-niches';

export const DELETE = handle<{ id: string; statementId: string }>(async ({ ctx, actor, params }) => removeStatement(ctx, requireActor(actor), params.id, params.statementId));
