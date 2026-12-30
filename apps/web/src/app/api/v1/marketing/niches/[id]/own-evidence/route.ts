import { handle, requireActor } from '@/server/http';
import { addOwnEvidence } from '@/server/services/marketing-niches';

export const POST = handle<{ id: string }>(async ({ ctx, actor, params }) => addOwnEvidence(ctx, requireActor(actor), params.id));
