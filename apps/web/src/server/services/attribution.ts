import type { Campaign } from '@dwell-east/domain';
import type { AttributionInput } from '@dwell-east/validation';
import type { ServiceContext } from '../context';
import { COLLECTIONS } from '../store/types';

/** Campaign ids derive from their code, so codes are unique and lookups need no index. */
export const campaignIdFor = (code: string) => `cmp_${code.toLowerCase().replace(/[^a-z0-9-]/g, '')}`;

/** Match utm_campaign to a campaign that has actually run. Unknown codes stay on the lead as text but credit nothing. */
export async function resolveCampaign(ctx: ServiceContext, a: AttributionInput | null | undefined): Promise<Campaign | null> {
  if (!a?.utmCampaign) return null;
  const c = await ctx.store.get<Campaign>(COLLECTIONS.campaigns, campaignIdFor(a.utmCampaign));
  return c && c.code === a.utmCampaign.toLowerCase() && ['ACTIVE', 'PAUSED', 'COMPLETED'].includes(c.status) ? c : null;
}
