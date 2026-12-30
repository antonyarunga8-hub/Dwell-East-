"""One-off generator used to scaffold apps/web/src/app/api route handlers. Kept for reference; files are hand-maintained after generation, so it never replaces one that exists."""
import os, sys

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'apps', 'web', 'src', 'app', 'api')

R = {}

R['health/route.ts'] = """import { NextResponse } from 'next/server';
import { integrationStatus } from '@dwell-east/config';
import { getContext } from '@/server/container';

export const dynamic = 'force-dynamic';

/** Liveness + configuration report. Reports which integrations are configured — never secrets. */
export async function GET() {
  try {
    const ctx = await getContext();
    const started = Date.now();
    await ctx.store.query('locations', { limit: 1 });
    return NextResponse.json({ ok: true, data: { status: 'ok', env: ctx.env.APP_ENV, store: ctx.store.kind, storeLatencyMs: Date.now() - started, integrations: integrationStatus(ctx.env) } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: { code: 'INTERNAL', message: (e as Error).message } }, { status: 503 });
  }
}
"""

R['v1/properties/route.ts'] = """import { handle, parseBody, parseQuery, requireActor } from '@/server/http';
import { propertyInputSchema, propertySearchSchema } from '@dwell-east/validation';
import { searchProperties } from '@/server/services/search';
import { createProperty } from '@/server/services/properties';

export const GET = handle(async ({ req, ctx }) => searchProperties(ctx, parseQuery(req, propertySearchSchema)), { rateLimit: { limit: 120, windowMs: 60_000 } });
export const POST = handle(async ({ req, ctx, actor }) => createProperty(ctx, requireActor(actor), await parseBody(req, propertyInputSchema)));
"""

R['v1/properties/[id]/route.ts'] = """import { DomainError } from '@dwell-east/domain';
import { propertyInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getPropertyForEditor, getPublicPropertyDetail, updateProperty } from '@/server/services/properties';

export const GET = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  if (req.nextUrl.searchParams.get('edit') === '1') return getPropertyForEditor(ctx, requireActor(actor), params.id);
  const d = await getPublicPropertyDetail(ctx, params.id);
  if (!d) throw new DomainError('NOT_FOUND', 'Property not found');
  return d;
});
export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateProperty(ctx, requireActor(actor), params.id, await parseBody(req, propertyInputSchema)));
"""

R['v1/properties/[id]/status/route.ts'] = """import { propertyStatusChangeSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { changePropertyStatus } from '@/server/services/properties';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, propertyStatusChangeSchema);
  return changePropertyStatus(ctx, requireActor(actor), params.id, b.to, b.note);
});
"""

R['v1/search/suggestions/route.ts'] = """import { handle } from '@/server/http';
import { searchSuggestions } from '@/server/services/search';

export const GET = handle(async ({ req, ctx }) => searchSuggestions(ctx, (req.nextUrl.searchParams.get('q') ?? '').slice(0, 80)), { rateLimit: { limit: 240, windowMs: 60_000 } });
"""

R['v1/enquiries/route.ts'] = """import { enquiryInputSchema } from '@dwell-east/validation';
import { handle, parseBody } from '@/server/http';
import { submitEnquiry } from '@/server/services/crm';

export const POST = handle(async ({ req, ctx, actor }) => {
  const r = await submitEnquiry(ctx, actor, await parseBody(req, enquiryInputSchema));
  return { enquiryId: r.enquiryId, leadId: r.leadId };
}, { rateLimit: { limit: 10, windowMs: 10 * 60_000 } });
"""

R['v1/viewings/route.ts'] = """import { viewingRequestSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { agentViewings, requestViewing } from '@/server/services/viewings';

export const POST = handle(async ({ req, ctx, actor }) => requestViewing(ctx, actor, await parseBody(req, viewingRequestSchema)), { rateLimit: { limit: 10, windowMs: 10 * 60_000 } });
export const GET = handle(async ({ req, ctx, actor }) => {
  const scope = req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'own';
  const from = req.nextUrl.searchParams.get('from') ?? new Date(Date.now() - 7 * 86400_000).toISOString();
  return agentViewings(ctx, requireActor(actor), scope, from);
});
"""

R['v1/viewings/[id]/actions/route.ts'] = """import { viewingActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { actOnViewing } from '@/server/services/viewings';

export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => actOnViewing(ctx, requireActor(actor), params.id, await parseBody(req, viewingActionSchema)));
"""

R['v1/me/route.ts'] = """import { DomainError } from '@dwell-east/domain';
import { profileUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getMe, updateProfile } from '@/server/services/users';

export const GET = handle(async ({ ctx, identity }) => {
  const me = await getMe(ctx, identity);
  if (!me) throw new DomainError('NOT_FOUND', 'REGISTRATION_INCOMPLETE');
  return me;
});
export const PATCH = handle(async ({ req, ctx, actor }) => updateProfile(ctx, requireActor(actor), await parseBody(req, profileUpdateSchema)));
"""

R['v1/me/registration/route.ts'] = """import { registrationCompleteSchema } from '@dwell-east/validation';
import { handle, parseBody } from '@/server/http';
import { completeRegistration } from '@/server/services/users';

export const POST = handle(async ({ req, ctx, identity }) => completeRegistration(ctx, identity, await parseBody(req, registrationCompleteSchema)));
"""

R['v1/me/favourites/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { addFavourite, listFavourites, removeFavourite } from '@/server/services/users';

export const GET = handle(async ({ ctx, actor }) => listFavourites(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => addFavourite(ctx, requireActor(actor), (await parseBody(req, z.object({ propertyId: z.string().min(1).max(128) }))).propertyId));
export const DELETE = handle(async ({ req, ctx, actor }) => removeFavourite(ctx, requireActor(actor), req.nextUrl.searchParams.get('propertyId') ?? ''));
"""

R['v1/me/enquiries/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { myEnquiries } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myEnquiries(ctx, requireActor(actor)));
"""
R['v1/me/viewings/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { myViewings } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myViewings(ctx, requireActor(actor)));
"""
R['v1/me/payments/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { myPayments } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myPayments(ctx, requireActor(actor)));
"""
R['v1/me/notifications/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { markNotificationsRead, myNotifications } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => myNotifications(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => markNotificationsRead(ctx, requireActor(actor), (await parseBody(req, z.object({ ids: z.array(z.string().max(200)).max(100) }))).ids));
"""
R['v1/me/deletion-request/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { requestAccountDeletion } from '@/server/services/users';
export const POST = handle(async ({ req, ctx, actor }) => requestAccountDeletion(ctx, requireActor(actor), (await parseBody(req, z.object({ reason: z.string().max(1000).optional() }))).reason));
"""
R['v1/me/push-tokens/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { registerPushToken } from '@/server/services/users';
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, z.object({ token: z.string().max(200), platform: z.enum(['ios', 'android']) }));
  return registerPushToken(ctx, requireActor(actor), b.token, b.platform);
});
"""

R['v1/crm/dashboard/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { agentDashboard } from '@/server/services/crm';
export const GET = handle(async ({ ctx, actor }) => agentDashboard(ctx, requireActor(actor)));
"""
R['v1/crm/leads/route.ts'] = """import { z } from 'zod';
import { LEAD_STAGES } from '@dwell-east/domain';
import { handle, parseQuery, requireActor } from '@/server/http';
import { listLeads } from '@/server/services/crm';
const q = z.object({ stage: z.enum(LEAD_STAGES).optional(), scope: z.enum(['mine', 'agency', 'all', 'unassigned']).optional(), page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(100).optional() });
export const GET = handle(async ({ req, ctx, actor }) => listLeads(ctx, requireActor(actor), parseQuery(req, q)));
"""
R['v1/crm/leads/[id]/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { getLeadDetail } from '@/server/services/crm';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getLeadDetail(ctx, requireActor(actor), params.id));
"""
R['v1/crm/leads/[id]/stage/route.ts'] = """import { leadStageChangeSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { changeLeadStage } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, leadStageChangeSchema);
  return changeLeadStage(ctx, requireActor(actor), params.id, b.to, { lostReason: b.lostReason, note: b.note });
});
"""
R['v1/crm/leads/[id]/assign/route.ts'] = """import { leadAssignSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { assignLead } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  const b = await parseBody(req, leadAssignSchema);
  return assignLead(ctx, requireActor(actor), params.id, b.agentId, b.reason);
});
"""
R['v1/crm/leads/[id]/activities/route.ts'] = """import { activityInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { logActivity } from '@/server/services/crm';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => logActivity(ctx, requireActor(actor), params.id, await parseBody(req, activityInputSchema)));
"""
R['v1/crm/tasks/route.ts'] = """import { taskInputSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createTask, listTasks } from '@/server/services/crm';
export const GET = handle(async ({ req, ctx, actor }) => listTasks(ctx, requireActor(actor), { scope: req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'mine' }));
export const POST = handle(async ({ req, ctx, actor }) => createTask(ctx, requireActor(actor), await parseBody(req, taskInputSchema)));
"""
R['v1/crm/tasks/[id]/route.ts'] = """import { taskUpdateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { updateTask } from '@/server/services/crm';
export const PATCH = handle<{ id: string }>(async ({ req, ctx, actor, params }) => updateTask(ctx, requireActor(actor), params.id, await parseBody(req, taskUpdateSchema)));
"""
R['v1/agent/listings/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { listAgentProperties } from '@/server/services/properties';
export const GET = handle(async ({ req, ctx, actor }) => listAgentProperties(ctx, requireActor(actor), req.nextUrl.searchParams.get('scope') === 'agency' ? 'agency' : 'own'));
"""
R['v1/agencies/route.ts'] = """import { agencyApplicationSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { applyForAgency } from '@/server/services/agencies';
export const POST = handle(async ({ req, ctx, actor }) => applyForAgency(ctx, requireActor(actor), await parseBody(req, agencyApplicationSchema)));
"""
R['v1/agencies/members/route.ts'] = """import { DomainError } from '@dwell-east/domain';
import { agencyInviteSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { agencyMembers, inviteMember } from '@/server/services/agencies';
export const GET = handle(async ({ ctx, actor }) => {
  const a = requireActor(actor);
  if (!a.agencyId) throw new DomainError('FORBIDDEN', 'No agency');
  return agencyMembers(ctx, a, a.agencyId);
});
export const POST = handle(async ({ req, ctx, actor }) => inviteMember(ctx, requireActor(actor), await parseBody(req, agencyInviteSchema)));
"""
R['v1/agencies/join/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { acceptInvitation } from '@/server/services/agencies';
export const POST = handle(async ({ req, ctx, actor }) => acceptInvitation(ctx, requireActor(actor), (await parseBody(req, z.object({ invite: z.string().max(300) }))).invite));
"""
R['v1/agents/[id]/active/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { setAgentActive } from '@/server/services/agencies';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  await setAgentActive(ctx, requireActor(actor), params.id, (await parseBody(req, z.object({ active: z.boolean() }))).active);
  return { ok: true };
});
"""
R['v1/payments/stk-push/route.ts'] = """import { paymentInitiateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { initiatePayment } from '@/server/services/payments';
export const POST = handle(async ({ req, ctx, actor }) => initiatePayment(ctx, requireActor(actor), await parseBody(req, paymentInitiateSchema)), { rateLimit: { limit: 5, windowMs: 5 * 60_000 } });
"""
R['v1/payments/[paymentId]/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { getPaymentForActor } from '@/server/services/payments';
export const GET = handle<{ paymentId: string }>(async ({ ctx, actor, params }) => getPaymentForActor(ctx, requireActor(actor), params.paymentId));
"""
R['v1/payments/daraja/callback/[token]/route.ts'] = """import { NextResponse, type NextRequest } from 'next/server';
import { getContext } from '@/server/container';
import { processDarajaCallback, verifyCallbackToken } from '@/server/services/payments';
import { rateLimit } from '@/server/rate-limit';
import { clientIp } from '@/server/http';

/**
 * Daraja STK callback. Authenticated by the secret path token (Daraja does not sign callbacks); optionally restrict by
 * Safaricom IP ranges at the edge. Always acknowledges with ResultCode 0 once the payload is stored, so Safaricom does
 * not retry indefinitely; processing is idempotent either way.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const ctx = await getContext();
  const { token } = await params;
  if (!verifyCallbackToken(ctx, token)) return new NextResponse(null, { status: 404 });
  try {
    rateLimit(`daraja:${clientIp(req)}`, 600, 60_000);
    const body = await req.json().catch(() => null);
    const r = await processDarajaCallback(ctx, body);
    console.info('[daraja] callback', r.outcome, r.paymentId);
    return NextResponse.json({ ResultCode: 0, ResultDesc: 'Accepted' });
  } catch (e) {
    console.error('[daraja] callback processing failed', e);
    return NextResponse.json({ ResultCode: 1, ResultDesc: 'Temporary failure' }, { status: 500 });
  }
}
"""
R['v1/webhooks/whatsapp/route.ts'] = """import { NextResponse, type NextRequest } from 'next/server';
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
"""
R['v1/support/route.ts'] = """import { supportTicketSchema } from '@dwell-east/validation';
import { newId } from '@dwell-east/utilities';
import { handle, parseBody } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, supportTicketSchema);
  const now = ctx.now().toISOString();
  const t = { id: newId('tkt'), uid: actor?.uid ?? null, email: b.email, subject: b.subject, message: b.message, category: b.category, status: 'OPEN', assigneeUid: null, createdAt: now, updatedAt: now };
  await ctx.store.create(COLLECTIONS.supportTickets, t.id, t);
  return { ticketId: t.id };
}, { rateLimit: { limit: 5, windowMs: 10 * 60_000 } });
"""

# ---- CMS ----
R['v1/cms/documents/route.ts'] = """import { cmsDocumentCreateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createDocument, listDocuments } from '@/server/services/cms';
export const GET = handle(async ({ ctx, actor }) => listDocuments(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createDocument(ctx, requireActor(actor), await parseBody(req, cmsDocumentCreateSchema)));
"""
R['v1/cms/documents/[id]/route.ts'] = """import { cmsRevisionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { getForEditor, saveDraft } from '@/server/services/cms';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => getForEditor(ctx, requireActor(actor), params.id));
export const PUT = handle<{ id: string }>(async ({ req, ctx, actor, params }) => saveDraft(ctx, requireActor(actor), params.id, await parseBody(req, cmsRevisionSchema)));
"""
R['v1/cms/documents/[id]/workflow/route.ts'] = """import { cmsWorkflowActionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { runWorkflow } from '@/server/services/cms';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => runWorkflow(ctx, requireActor(actor), params.id, await parseBody(req, cmsWorkflowActionSchema)));
"""
R['v1/cms/documents/[id]/revisions/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { listRevisions } from '@/server/services/cms';
export const GET = handle<{ id: string }>(async ({ ctx, actor, params }) => listRevisions(ctx, requireActor(actor), params.id));
"""
R['v1/cms/redirects/route.ts'] = """import { cmsRedirectSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createRedirect } from '@/server/services/cms';
export const POST = handle(async ({ req, ctx, actor }) => createRedirect(ctx, requireActor(actor), await parseBody(req, cmsRedirectSchema)));
"""

# ---- Admin ----
R['v1/admin/properties/route.ts'] = """import { handle, requireActor } from '@/server/http';
import { moderationQueue } from '@/server/services/properties';
export const GET = handle(async ({ ctx, actor }) => moderationQueue(ctx, requireActor(actor)));
"""
R['v1/admin/properties/[id]/moderation/route.ts'] = """import { moderationDecisionSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { moderateProperty } from '@/server/services/properties';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => moderateProperty(ctx, requireActor(actor), params.id, await parseBody(req, moderationDecisionSchema)));
"""
R['v1/admin/properties/[id]/featured/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { setFeatured } from '@/server/services/properties';
export const POST = handle<{ id: string }>(async ({ req, ctx, actor, params }) => {
  await setFeatured(ctx, requireActor(actor), params.id, (await parseBody(req, z.object({ featured: z.boolean() }))).featured);
  return { ok: true };
});
"""
R['v1/admin/payments/route.ts'] = """import { PAYMENT_STATUSES } from '@dwell-east/domain';
import { handle, requireActor } from '@/server/http';
import { listPaymentsAdmin } from '@/server/services/payments';
export const GET = handle(async ({ req, ctx, actor }) => {
  const s = req.nextUrl.searchParams.get('status');
  return listPaymentsAdmin(ctx, requireActor(actor), s && (PAYMENT_STATUSES as readonly string[]).includes(s) ? (s as (typeof PAYMENT_STATUSES)[number]) : undefined);
});
"""
R['v1/admin/payments/[paymentId]/reconcile/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { reconcilePayment } from '@/server/services/payments';
const schema = z.object({ resolution: z.enum(['SUCCESSFUL', 'FAILED', 'REVERSED']), receipt: z.string().regex(/^[A-Z0-9]{8,12}$/).optional(), note: z.string().trim().min(5).max(1000) });
export const POST = handle<{ paymentId: string }>(async ({ req, ctx, actor, params }) => {
  await reconcilePayment(ctx, requireActor(actor), params.paymentId, await parseBody(req, schema));
  return { ok: true };
});
"""
R['v1/admin/settings/payments/route.ts'] = """import { z } from 'zod';
import { handle, parseBody, requireActor } from '@/server/http';
import { getPaymentSettings, updatePaymentSettings } from '@/server/services/payments';
import { requirePermission } from '@dwell-east/permissions';
export const GET = handle(async ({ ctx, actor }) => { requirePermission(requireActor(actor), 'payment:read:any'); return getPaymentSettings(ctx); });
export const PUT = handle(async ({ req, ctx, actor }) => updatePaymentSettings(ctx, requireActor(actor), await parseBody(req, z.object({ viewingDepositMinor: z.number().int().positive().max(100_000_000).nullable(), reservationDepositMinor: z.number().int().positive().max(1_000_000_000).nullable() }))));
"""
R['v1/admin/audit/route.ts'] = """import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS, type Where } from '@/server/store/types';
export const GET = handle(async ({ req, ctx, actor }) => {
  requirePermission(requireActor(actor), 'audit:read');
  const kind = req.nextUrl.searchParams.get('kind');
  const id = req.nextUrl.searchParams.get('id');
  const where: Where[] = [];
  if (kind) where.push(['resource.kind', '==', kind]);
  if (id) where.push(['resource.id', '==', id]);
  return ctx.store.query(COLLECTIONS.auditLogs, { where, orderBy: [['at', 'desc']], limit: 200 });
});
"""
R['v1/admin/users/route.ts'] = """import { requirePermission } from '@dwell-east/permissions';
import { roleAssignmentSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
import { setUserRoles } from '@/server/services/users';
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'user:read');
  return ctx.store.query(COLLECTIONS.users, { orderBy: [['createdAt', 'desc']], limit: 200 });
});
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, roleAssignmentSchema);
  await setUserRoles(ctx, requireActor(actor), b.uid, b.roles);
  return { ok: true };
});
"""
R['v1/admin/agencies/route.ts'] = """import { z } from 'zod';
import { requirePermission } from '@dwell-east/permissions';
import { handle, parseBody, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
import { approveAgency } from '@/server/services/agencies';
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'agency:approve');
  return ctx.store.query(COLLECTIONS.agencies, { orderBy: [['createdAt', 'desc']], limit: 300 });
});
export const POST = handle(async ({ req, ctx, actor }) => {
  const b = await parseBody(req, z.object({ agencyId: z.string().max(128), approve: z.boolean() }));
  await approveAgency(ctx, requireActor(actor), b.agencyId, b.approve);
  return { ok: true };
});
"""
R['v1/admin/notifications/route.ts'] = """import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS, type Where } from '@/server/store/types';
export const GET = handle(async ({ req, ctx, actor }) => {
  requirePermission(requireActor(actor), 'notification:monitor');
  const status = req.nextUrl.searchParams.get('status');
  const where: Where[] = status ? [['status', '==', status]] : [];
  const [notifications, executions] = await Promise.all([
    ctx.store.query(COLLECTIONS.notifications, { where, orderBy: [['createdAt', 'desc']], limit: 200 }),
    ctx.store.query(COLLECTIONS.automationExecutions, { where: [['status', 'in', ['PENDING', 'FAILED']]], limit: 100 }),
  ]);
  return { notifications, failedExecutions: executions };
});
"""
R['v1/admin/reports/route.ts'] = """import { requirePermission } from '@dwell-east/permissions';
import { handle, requireActor } from '@/server/http';
import { COLLECTIONS } from '@/server/store/types';
/** Platform report computed from actual records (no estimated or illustrative figures). */
export const GET = handle(async ({ ctx, actor }) => {
  requirePermission(requireActor(actor), 'reports:platform');
  const c = (col: string, where: [string, '==' | 'in', unknown][] = []) => ctx.store.count(col, where);
  const [users, agencies, agents, available, pending, leads, converted, lost, viewings, payments, successful, reconciliation] = await Promise.all([
    c(COLLECTIONS.users), c(COLLECTIONS.agencies, [['status', '==', 'ACTIVE']]), c(COLLECTIONS.agents, [['active', '==', true]]),
    c(COLLECTIONS.properties, [['status', '==', 'AVAILABLE']]), c(COLLECTIONS.properties, [['status', '==', 'PENDING_REVIEW']]),
    c(COLLECTIONS.leads), c(COLLECTIONS.leads, [['stage', '==', 'CONVERTED']]), c(COLLECTIONS.leads, [['stage', '==', 'LOST']]),
    c(COLLECTIONS.viewings), c(COLLECTIONS.payments), c(COLLECTIONS.payments, [['status', '==', 'SUCCESSFUL']]), c(COLLECTIONS.payments, [['status', '==', 'RECONCILIATION_REQUIRED']]),
  ]);
  return { users, activeAgencies: agencies, activeAgents: agents, availableListings: available, pendingReview: pending, leads, converted, lost, conversionRate: converted + lost ? converted / (converted + lost) : null, viewings, payments, successfulPayments: successful, paymentsNeedingReconciliation: reconciliation, generatedAt: ctx.now().toISOString() };
});
"""

# ---- Cron (protected by CRON_SECRET) ----
R['cron/[job]/route.ts'] = """import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { getContext } from '@/server/container';
import { sweepOutbox } from '@/server/services/events';
import { escalateOverdueLeads } from '@/server/services/crm';
import { sendViewingReminders } from '@/server/services/viewings';
import { sweepPendingPayments } from '@/server/services/payments';
import { publishScheduled } from '@/server/services/cms';

const JOBS = {
  outbox: sweepOutbox,
  'lead-escalation': escalateOverdueLeads,
  'viewing-reminders': sendViewingReminders,
  'payment-sweep': sweepPendingPayments,
  'cms-scheduled': publishScheduled,
} as const;

/** Scheduled jobs. Call with `Authorization: Bearer $CRON_SECRET` every 5 minutes (Cloud Scheduler / Vercel Cron). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ job: string }> }) {
  const ctx = await getContext();
  const secret = ctx.env.CRON_SECRET;
  const given = (req.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) return new NextResponse(null, { status: 401 });
  const { job } = await params;
  const fn = JOBS[job as keyof typeof JOBS];
  if (!fn) return new NextResponse(null, { status: 404 });
  const processed = await fn(ctx);
  return NextResponse.json({ ok: true, data: { job, processed } });
}
"""

# ---- Development-only fixtures ----
R['dev/seed/route.ts'] = """import { NextResponse } from 'next/server';
import { getContext } from '@/server/container';
import { seedDevelopmentFixtures } from '@/server/dev-fixtures';

/**
 * DEVELOPMENT ONLY. Creates clearly labelled test accounts (and, with ?listings=1, "[DEV FIXTURE]" listings) in the
 * in-memory store. Refuses outside development/test or when the Firestore store is in use.
 */
export async function POST(req: Request) {
  const ctx = await getContext();
  if (!ctx.env.DEV_AUTH_ENABLED || (ctx.env.APP_ENV !== 'development' && ctx.env.APP_ENV !== 'test') || ctx.store.kind !== 'memory') {
    return new NextResponse(null, { status: 404 });
  }
  const withListings = new URL(req.url).searchParams.get('listings') === '1';
  return NextResponse.json({ ok: true, data: await seedDevelopmentFixtures(ctx, withListings) });
}
"""

written = 0
for path, body in R.items():
    full = os.path.join(ROOT, path)
    if os.path.exists(full):
        continue
    written += 1
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w', newline='\n') as f:
        f.write(body)
print(written, 'route files written;', len(R) - written, 'already exist and were left alone')
