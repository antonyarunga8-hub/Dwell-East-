import { DomainError } from '@dwell-east/domain';
import { propertyInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getPropertyForEditor, getPublicPropertyDetail, updateProperty } from '@/server/services/properties';

export const GET = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  if (req.nextUrl.searchParams.get('edit') === '1') return getPropertyForEditor(ctx, requireActor(actor), params.id);
  const d = await getPublicPropertyDetail(ctx, params.id);
  if (!d) throw new DomainError('NOT_FOUND', 'Property not found');
  return d;
});
export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateProperty(ctx, requireActor(actor), params.id, await parseBody(req, propertyInputSchema)));
