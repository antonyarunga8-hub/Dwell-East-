import { handle, requireActor } from '@/server/http';
import { jobsOverview } from '@/server/services/jobs';

export const GET = handle(async ({ ctx, actor }) => jobsOverview(ctx, requireActor(actor)));
