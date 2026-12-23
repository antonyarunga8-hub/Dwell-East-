import { NextResponse } from 'next/server';
import { getContext } from '@/server/container';
import { MemoryBlobStore } from '@/server/integrations/blob';

/** Serves in-memory uploads in local development only. Deployed environments serve media from Firebase Storage. */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const ctx = await getContext();
  if (!(ctx.blobs instanceof MemoryBlobStore)) return new NextResponse(null, { status: 404 });
  const blob = ctx.blobs.blobs.get((await params).path.join('/'));
  if (!blob) return new NextResponse(null, { status: 404 });
  return new NextResponse(Buffer.from(blob.bytes), { headers: { 'content-type': blob.contentType, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } });
}
