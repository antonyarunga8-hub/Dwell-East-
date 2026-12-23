import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { addFavourite, listFavourites, removeFavourite } from '@/server/services/users';

export const GET = handle(async ({ ctx, actor }) => listFavourites(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => addFavourite(ctx, requireActor(actor), (await parseBody(req, z.object({ propertyId: z.string().min(1).max(128) }))).propertyId));
export const DELETE = handle(async ({ req, ctx, actor }) => removeFavourite(ctx, requireActor(actor), req.nextUrl.searchParams.get('propertyId') ?? ''));
