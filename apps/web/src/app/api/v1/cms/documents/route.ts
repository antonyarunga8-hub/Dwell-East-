import { cmsDocumentCreateSchema } from '@dwell-east/validation';
import { handle, parseBody, requireActor } from '@/server/http';
import { createDocument, listDocuments } from '@/server/services/cms';
export const GET = handle(async ({ ctx, actor }) => listDocuments(ctx, requireActor(actor)));
export const POST = handle(async ({ req, ctx, actor }) => createDocument(ctx, requireActor(actor), await parseBody(req, cmsDocumentCreateSchema)));
