import { handle, requireActor } from '@/server/http';
import { marketingTeam, publishablePlatforms } from '@/server/services/marketing';

/** Who can be given work, and which outbound channels really work in this deployment. */
export const GET = handle(async ({ ctx, actor }) => ({ people: await marketingTeam(ctx, requireActor(actor)), emailConfigured: !!ctx.integrations.email, publishable: publishablePlatforms(ctx) }));
