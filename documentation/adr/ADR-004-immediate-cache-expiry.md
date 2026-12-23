# ADR-004 — Immediate cache expiry for publishing and availability changes

**Status:** ACCEPTED (engineering decision; found by the e2e suite on 2026-12-23)

## Context
`revalidateTag(tag, 'max')` is stale-while-revalidate: the first request after a change still gets the cached response. The e2e test "Test C" showed that a CMS page requested while it was a draft kept returning 404 for one more request after it was published. By the same logic, an archived page or an unavailable listing could be served stale once.

## Decision
`ctx.revalidate()` calls `revalidateTag(tag, { expire: 0 })`. Cache entries expire immediately when a listing's status changes, CMS content is published, unpublished or archived, or redirects change. The time-based `revalidate` values only act as a safety net.

## Consequence
The first request after a change renders fresh, which costs slightly more. That is acceptable at current traffic.
