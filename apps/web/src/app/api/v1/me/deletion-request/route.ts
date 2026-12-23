import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { requestAccountDeletion } from '@/server/services/users';
export const POST = handle(async ({ req, ctx, actor }) => requestAccountDeletion(ctx, requireActor(actor), (await parseBody(req, z.object({ reason: z.string().max(1000).optional() }))).reason));
