import { cmsRedirectSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createRedirect, listRedirects } from '@/server/services/cms';
export const GET = handle(async ({ ctx, actor }) => listRedirects(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createRedirect(ctx, requireActor(actor), await parseBody(req, cmsRedirectSchema)));
