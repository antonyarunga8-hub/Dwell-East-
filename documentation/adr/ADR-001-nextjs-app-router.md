# ADR-001 — Next.js App Router

**Status:** ACCEPTED (client decision; preserved)

## Decision
The web platform uses Next.js App Router with React Server Components, ISR for public pages, Route Handlers for the API, server-generated SEO metadata and server-only secrets.

## Implementation notes
- Public property pages (`/property/[slug]`) are ISR. Data comes through `unstable_cache` entries tagged per property, per search, per CMS document and for the sitemap (`apps/web/src/server/public-data.ts`).
- Every service mutation that changes public data calls `ctx.revalidate(tags)`. In the app this maps to `revalidateTag(tag, { expire: 0 })`, which expires the entry immediately (see ADR-004).
- Route Handlers under `/api/v1/*` are thin wrappers (`handle()` in `server/http.ts`). They parse input with the shared Zod schemas and call application services. No business logic lives in routes or UI components.
- Secrets are only read in `server/` modules, which import `server-only`.
