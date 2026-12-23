import { handle } from '@/server/http';
import { searchSuggestions } from '@/server/services/search';

export const GET = handle(async ({ req, ctx }) => searchSuggestions(ctx, (req.nextUrl.searchParams.get('q') ?? '').slice(0, 80)), { rateLimit: { limit: 240, windowMs: 60_000 } });
