import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { propertyInputSchema, propertySearchSchema } from '@dwell-east/validation';
import { searchProperties } from '@/server/services/search';
import { createProperty } from '@/server/services/properties';

export const GET = handle(async ({ req, ctx }) => searchProperties(ctx, parseQuery(req, propertySearchSchema)), { rateLimit: { limit: 120, windowMs: 60_000 } });
export const POST = handle(async ({ req, ctx, actor }) => createProperty(ctx, requireActor(actor), await parseBody(req, propertyInputSchema)));
