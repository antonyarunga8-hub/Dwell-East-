import { NextResponse, type NextRequest } from 'next/server';
import { getContext } from '@/server/container';
import { applyWhatsAppStatus } from '@/server/services/notifications';

/** Meta webhook verification handshake. */
export async function GET(req: NextRequest) {
  const ctx = await getContext();
  const p = req.nextUrl.searchParams;
  if (p.get('hub.mode') === 'subscribe' && ctx.env.WHATSAPP_VERIFY_TOKEN && p.get('hub.verify_token') === ctx.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(p.get('hub.challenge') ?? '', { status: 200 });
  }
  return new NextResponse(null, { status: 403 });
}

/** Delivery status updates — the only source of DELIVERED/READ/FAILED for WhatsApp notifications. */
export async function POST(req: NextRequest) {
  const ctx = await getContext();
  const raw = await req.text();
  if (!ctx.integrations.whatsapp?.verifySignature(raw, req.headers.get('x-hub-signature-256'))) return new NextResponse(null, { status: 401 });
  const body = JSON.parse(raw) as { entry?: { changes?: { value?: { statuses?: { id: string; status: string; errors?: { title: string }[] }[] } }[] }[] };
  for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) for (const s of ch.value?.statuses ?? []) {
    await applyWhatsAppStatus(ctx, s.id, s.status, s.errors?.[0]?.title);
  }
  return NextResponse.json({ ok: true });
}
