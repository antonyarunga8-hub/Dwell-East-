/**
 * Lead routing engine. Pure function: given the lead context, candidate agents and the configured strategy, decide who
 * gets the lead. Persisting the assignment (and its audit/history) is the CRM service's job.
 */
export type RoutingStrategy = 'LISTING_AGENT' | 'ROUND_ROBIN' | 'LEAST_OPEN_LEADS' | 'UNASSIGNED_QUEUE';

export interface RoutingCandidate {
  agentId: string;
  agencyId: string | null;
  active: boolean;
  acceptingLeads: boolean;
  openLeadCount: number;
  lastAssignedAt: string | null;
}

export interface RoutingContext {
  listingAgentId: string | null;
  listingAgencyId: string | null;
  strategy: RoutingStrategy;
  /** Fallback when the listing agent is unavailable. */
  fallback: Exclude<RoutingStrategy, 'LISTING_AGENT'>;
}

export type RoutingDecision =
  | { kind: 'AGENT'; agentId: string; reason: string }
  | { kind: 'QUEUE'; agencyId: string | null; reason: string };

function eligible(c: RoutingCandidate, agencyId: string | null) {
  return c.active && c.acceptingLeads && (agencyId === null || c.agencyId === agencyId);
}

export function routeLead(ctx: RoutingContext, candidates: RoutingCandidate[]): RoutingDecision {
  const strategy = ctx.strategy;
  if (strategy === 'LISTING_AGENT' && ctx.listingAgentId) {
    const agent = candidates.find((c) => c.agentId === ctx.listingAgentId);
    if (agent && agent.active && agent.acceptingLeads) return { kind: 'AGENT', agentId: agent.agentId, reason: 'Listing agent' };
    return routeLead({ ...ctx, strategy: ctx.fallback }, candidates);
  }
  // Agency isolation: a listing's lead is only routed within its own agency (or to independent agents for independent listings).
  const pool = candidates.filter((c) => eligible(c, ctx.listingAgencyId));
  if (strategy === 'UNASSIGNED_QUEUE' || pool.length === 0) {
    return { kind: 'QUEUE', agencyId: ctx.listingAgencyId, reason: pool.length === 0 ? 'No eligible agent available' : 'Queue strategy' };
  }
  if (strategy === 'LEAST_OPEN_LEADS') {
    const pick = [...pool].sort((a, b) => a.openLeadCount - b.openLeadCount || a.agentId.localeCompare(b.agentId))[0]!;
    return { kind: 'AGENT', agentId: pick.agentId, reason: 'Fewest open leads' };
  }
  // ROUND_ROBIN: least recently assigned first; never-assigned agents first.
  const pick = [...pool].sort((a, b) => (a.lastAssignedAt ?? '').localeCompare(b.lastAssignedAt ?? '') || a.agentId.localeCompare(b.agentId))[0]!;
  return { kind: 'AGENT', agentId: pick.agentId, reason: 'Round robin' };
}

/** Lead escalation: a lead still in NEW/ASSIGNED past the SLA is escalated to the agency/platform queue. */
export function isLeadOverdue(stage: string, stageEnteredAt: string, now: Date, slaMinutes: number): boolean {
  if (stage !== 'NEW' && stage !== 'ASSIGNED') return false;
  return now.getTime() - new Date(stageEnteredAt).getTime() > slaMinutes * 60_000;
}
