import { registrationCompleteSchema } from '@dwell-east/validation';
import { handle, parseBody } from '@/server/http';
import { completeRegistration } from '@/server/services/users';

export const POST = handle(async ({ req, ctx, identity }) => completeRegistration(ctx, identity, await parseBody(req, registrationCompleteSchema)));
