import { handle, requireActor } from '@/server/http';
import { myEnquiryDetail } from '@/server/services/users';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => myEnquiryDetail(ctx, requireActor(actor), params.id));
