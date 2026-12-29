import { periodSchema } from '@dwell-east/validation';
import { handle, parseQuery, requireActor } from '@/server/http';
import { marketingReport } from '@/server/services/marketing';
export const GET = handle(async ({ req, ctx, actor }) => marketingReport(ctx, requireActor(actor), parseQuery(req, periodSchema)));
