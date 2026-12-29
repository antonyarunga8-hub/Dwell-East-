import type { DomainEvent, MarketingConsent } from '@dwell-east/domain';
import { newId } from '@dwell-east/utilities';
import type { ServiceContext } from '../context';
import { COLLECTIONS, type Tx } from '../store/types';
import { makeEvent, recordEventTx } from './events';

/** Record a change of marketing consent with the change itself. Sending always reads the live preference. */
export function recordMarketingConsentTx(tx: Tx, ctx: ServiceContext, uid: string, granted: boolean, source: MarketingConsent['source'], events: DomainEvent[]) {
  const c: MarketingConsent = { id: newId('cns'), uid, granted, source, at: ctx.now().toISOString() };
  tx.create(COLLECTIONS.marketingConsents, c.id, c);
  if (source === 'REGISTRATION') return; // they have just made the choice themselves
  const ev = makeEvent(ctx, 'user.marketing_consent_changed', uid, { kind: 'user', id: uid }, { uid, granted });
  recordEventTx(tx, ev);
  events.push(ev);
}
