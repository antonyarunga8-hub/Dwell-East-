import type { NextRequest } from 'next/server';
import { actorFromIdentity, verifyRequestIdentity } from '@/server/auth';
import { getContext } from '@/server/container';
import { errorResponse, requireActor } from '@/server/http';
import { readSourcingDocument } from '@/server/services/sourcing';

/** Private file download. The only way to read an ID or ownership paper: permission-checked and audited every time. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; documentId: string }> }) {
  try {
    const ctx = await getContext();
    const actor = requireActor(await actorFromIdentity(ctx, await verifyRequestIdentity(ctx, req.headers)));
    const { id, documentId } = await params;
    const { doc, bytes } = await readSourcingDocument(ctx, actor, id, documentId);
    return new Response(Buffer.from(bytes), { headers: { 'content-type': doc.mimeType, 'content-disposition': `attachment; filename="${doc.name}"`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' } });
  } catch (e) {
    return errorResponse(e);
  }
}
