import { handle, requireActor } from '@/server/http';
import { listAgentProperties } from '@/server/services/properties';
export const GET = handle(async ({ req, ctx, actor }) => listAgentProperties(ctx, requireActor(actor), req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'own'));
