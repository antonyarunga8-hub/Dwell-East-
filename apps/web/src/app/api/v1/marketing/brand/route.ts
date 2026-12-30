import { brandSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getBrand, saveBrand } from '@/server/services/marketing-studio';

export const GET = handle(async ({ ctx, actor }) => getBrand(ctx, requireActor(actor)));
export const PUT = handle(async ({ req, ctx, actor }) => saveBrand(ctx, requireActor(actor), await parseBody(req, brandSchema)));
