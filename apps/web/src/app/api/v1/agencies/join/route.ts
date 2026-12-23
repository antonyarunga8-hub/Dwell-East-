import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { acceptInvitation } from '@/server/services/agencies';
export const POST = handle(async ({ req, ctx, actor }) => acceptInvitation(ctx, requireActor(actor), (await parseBody(req, z.object({ invite: z.string().max(300) }))).invite));
