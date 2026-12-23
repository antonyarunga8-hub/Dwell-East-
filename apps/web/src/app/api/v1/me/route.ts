import { DomainError } from '@dwell-east/domain';
import { profileUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getMe, updateProfile } from '@/server/services/users';

export const GET = handle(async ({ ctx, identity }) => {
  const me = await getMe(ctx, identity);
  if (!me) throw new DomainError('NOT_FOUND', 'REGISTRATION_INCOMPLETE');
  return me;
});
export const PATCH = handle(async ({ req, ctx, actor }) => updateProfile(ctx, requireActor(actor), await parseBody(req, profileUpdateSchema)));
