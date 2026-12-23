import { DomainError } from '@dwell-east/domain';
import { agencyInviteSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { agencyMembers, inviteMember } from '@/server/services/agencies';
export const GET = handle(async ({ ctx, actor }) => {
  const a = requireActor(actor);
  if (!a.agencyId) throw new DomainError('FORBIDDEN', 'No agency');
  return agencyMembers(ctx, a, a.agencyId);
});
export const POST = handle(async ({ req, ctx, actor }) => inviteMember(ctx, requireActor(actor), await parseBody(req, agencyInviteSchema)));
